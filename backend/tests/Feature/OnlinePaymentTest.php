<?php

namespace Tests\Feature;

use App\Models\Billing\Invoice;
use App\Models\Billing\Payment;
use App\Models\Billing\PaymentCheckout;
use App\Models\Billing\Subscription;
use App\Models\Directory\Business;
use App\Models\User;
use App\Services\Billing\BillingService;
use App\Services\Payments\BillplzClient;
use App\Services\Payments\OnlinePayments;
use App\Services\SettingService;
use Database\Seeders\DirectorySeeder;
use Database\Seeders\MonetisationSeeder;
use Database\Seeders\NewsSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OnlinePaymentTest extends TestCase
{
    use RefreshDatabase;

    private const KEY = 'S-s7b4yWpp9h7rrkNM1i3Z_g'; // the XSignature key in Billplz's own examples

    private User $owner;

    private Business $business;

    private string $number;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RolesAndPermissionsSeeder::class, NewsSeeder::class, DirectorySeeder::class, MonetisationSeeder::class]);
        Storage::fake('local');
        Storage::fake('media');
        Notification::fake();
        config([
            'services.web.url' => 'https://cendolsatay.test',
            'payments.billplz' => ['sandbox' => true, 'api_key' => 'test-key', 'collection_id' => 'col123', 'x_signature_key' => self::KEY],
            'payments.paypal' => ['sandbox' => true, 'client_id' => 'pp-id', 'client_secret' => 'pp-secret', 'currency' => 'MYR'],
        ]);
        app(SettingService::class)->update('payments', ['online_enabled' => true]);

        $this->owner = User::factory()->create(['name' => 'Owner Ong', 'email' => 'owner@example.com']);
        $moderator = User::factory()->create();
        $moderator->assignRole('moderator');
        Sanctum::actingAs($moderator, ['*']);
        $id = $this->postJson('/api/v1/admin/directory/businesses', [
            'sector' => 'food-drink',
            'name' => 'Kopitiam Ujian',
            'locations' => [['address' => '1 Jalan Hang Jebat', 'area' => 'jonker-street', 'latitude' => 2.1953, 'longitude' => 102.2471, 'hours' => []]],
        ])->assertCreated()->json('data.id');
        $this->business = Business::where('ulid', $id)->first();
        $this->business->members()->attach($this->owner->id, ['role' => 'owner']);

        Sanctum::actingAs($this->owner, ['*']);
        $this->number = $this->postJson("/api/v1/me/businesses/{$this->business->ulid}/plan", ['plan' => 'pro'])->assertCreated()->json('data.invoice.number');
    }

    private function fakeBillplz(): void
    {
        Http::fake([
            'www.billplz-sandbox.com/api/v4/payment_gateways' => Http::response(['payment_gateways' => [
                ['code' => 'TEST0001', 'active' => true, 'category' => 'fpx'],
                ['code' => 'MB2U0227', 'active' => true, 'category' => 'fpx'],
                ['code' => 'OCBC0229', 'active' => false, 'category' => 'fpx'],
                ['code' => 'BP-2C2PC', 'active' => true, 'category' => '2c2p'],
                ['code' => 'BP-RZRTNG', 'active' => true, 'category' => 'razer'],
            ]]),
            'www.billplz-sandbox.com/api/v3/bills' => Http::response(['id' => 'zq0tm2wc', 'url' => 'https://www.billplz-sandbox.com/bills/zq0tm2wc', 'paid' => false, 'state' => 'due']),
        ]);
    }

    /** Signs a payload the way Billplz does. */
    private function sign(array $data, string $prefix = ''): array
    {
        return $data + ['x_signature' => hash_hmac('sha256', BillplzClient::signatureSource($data, $prefix), self::KEY)];
    }

    public function test_signature_matches_billplz_documented_examples(): void
    {
        $callback = [
            'id' => 'zq0tm2wc', 'collection_id' => 'yhx5t1pp', 'paid' => 'true', 'state' => 'paid', 'amount' => '100', 'paid_amount' => '100',
            'due_at' => '2018-9-27', 'email' => 'tester@test.com', 'mobile' => '', 'name' => 'TESTER',
            'url' => 'http://www.billplz-sandbox.com/bills/zq0tm2wc', 'paid_at' => '2018-09-27 15:15:09 +0800',
            'x_signature' => '0fe0a20b8d557eeae570377783d062a3816a9ea80f368860bacfa7ec3ca4d00e',
        ];
        $this->assertTrue(app(BillplzClient::class)->validSignature($callback));
        $this->assertFalse(app(BillplzClient::class)->validSignature(['amount' => '999999'] + $callback));

        $return = ['id' => 'zq0tm2wc', 'paid' => 'true', 'paid_at' => '2018-09-27 15:15:09 +0800', 'x_signature' => '4aab095fe5a39b1d534500988f9a0cb085cd1b6d5bbb55dd4e02ea6fa102b47b'];
        $this->assertTrue(app(BillplzClient::class)->validSignature($return, 'billplz'));
    }

    public function test_owner_pays_by_fpx_and_the_callback_records_one_receipted_payment(): void
    {
        $this->fakeBillplz();
        $base = "/api/v1/me/businesses/{$this->business->ulid}/invoices/{$this->number}";

        $options = $this->getJson($base)->assertOk()->json('data.pay_online');
        $this->assertSame(['fpx', 'card', 'duitnow_qr', 'ewallet', 'paypal'], array_column($options, 'key'));
        $this->assertSame(['Maybank2u', 'Test bank 1 (sandbox)'], array_column($options[0]['choices'], 'label')); // inactive banks left out

        $this->postJson("{$base}/checkout", ['method' => 'fpx'])->assertUnprocessable(); // a bank is needed
        $url = $this->postJson("{$base}/checkout", ['method' => 'fpx', 'choice' => 'TEST0001'])->assertOk()->json('redirect_url');
        $this->assertSame('https://www.billplz-sandbox.com/bills/zq0tm2wc?auto_submit=true', $url);
        Http::assertSent(fn (HttpRequest $r) => str_ends_with($r->url(), '/v3/bills') && $r['reference_1'] === 'TEST0001' && $r['reference_1_label'] === 'Bank Code' && $r['amount'] === 7900);

        $checkout = PaymentCheckout::firstOrFail();
        $callback = $this->sign(['id' => 'zq0tm2wc', 'collection_id' => 'col123', 'paid' => 'true', 'state' => 'paid', 'amount' => '7900', 'paid_amount' => '7900', 'paid_at' => now()->format('Y-m-d H:i:s O'), 'transaction_id' => 'TX-1']);

        auth()->forgetGuards();
        $this->post('/api/v1/payments/billplz/callback', ['amount' => '1'] + $callback)->assertForbidden(); // tampered
        $this->post('/api/v1/payments/billplz/callback', $callback)->assertOk();
        $this->post('/api/v1/payments/billplz/callback', $callback)->assertOk(); // Billplz retries: still one payment

        $payment = Payment::sole();
        $this->assertSame([Payment::CONFIRMED, 'fpx', 'billplz', 7900], [$payment->status, $payment->method, $payment->driver, $payment->amount_sen]);
        $this->assertNotNull($payment->receipt_number);
        $this->assertSame(Invoice::PAID, Invoice::where('number', $this->number)->value('status'));
        $this->assertSame(PaymentCheckout::PAID, $checkout->fresh()->status);
        $this->assertSame('active', Subscription::first()->status); // paying turns the plan on, same as a checked slip

        // the browser coming back afterwards just lands on the invoice
        $this->get('/api/v1/payments/billplz/return/'.$checkout->ulid.'?'.http_build_query(['billplz' => $this->sign(['id' => 'zq0tm2wc', 'paid' => 'true', 'paid_at' => '2026-12-03 10:00:00 +0800'], 'billplz')]))
            ->assertRedirect("https://cendolsatay.test/my-business/{$this->business->ulid}/invoices/{$this->number}?payment=paid");
        $this->assertSame(1, Payment::count());
    }

    public function test_wallet_goes_straight_to_the_wallet_and_an_unpaid_return_records_nothing(): void
    {
        $this->fakeBillplz();
        $base = "/api/v1/me/businesses/{$this->business->ulid}/invoices/{$this->number}";
        $this->postJson("{$base}/checkout", ['method' => 'ewallet', 'choice' => 'nope'])->assertUnprocessable();
        $this->postJson("{$base}/checkout", ['method' => 'ewallet', 'choice' => 'tng'])->assertOk();
        Http::assertSent(fn (HttpRequest $r) => str_ends_with($r->url(), '/v3/bills') && $r['reference_1'] === 'BP-RZRTNG');

        $checkout = PaymentCheckout::firstOrFail();
        $query = http_build_query(['billplz' => $this->sign(['id' => 'zq0tm2wc', 'paid' => 'false', 'paid_at' => ''], 'billplz')]);
        $this->get("/api/v1/payments/billplz/return/{$checkout->ulid}?{$query}")->assertRedirect("https://cendolsatay.test/my-business/{$this->business->ulid}/invoices/{$this->number}?payment=failed");
        $this->assertSame(PaymentCheckout::FAILED, $checkout->fresh()->status);
        $this->assertSame(0, Payment::count());

        // a forged "paid" return is ignored
        $forged = http_build_query(['billplz' => ['id' => 'zq0tm2wc', 'paid' => 'true', 'paid_at' => '', 'x_signature' => str_repeat('0', 64)]]);
        $this->get("/api/v1/payments/billplz/return/{$checkout->ulid}?{$forged}")->assertRedirect();
        $this->assertSame(0, Payment::count());
    }

    public function test_paypal_is_captured_on_return_and_cancel_leaves_the_invoice_open(): void
    {
        Http::fake([
            'api-m.sandbox.paypal.com/v1/oauth2/token' => Http::response(['access_token' => 'tok', 'expires_in' => 32400]),
            'api-m.sandbox.paypal.com/v2/checkout/orders' => Http::response(['id' => 'ORDER-1', 'status' => 'PAYER_ACTION_REQUIRED', 'links' => [['rel' => 'payer-action', 'href' => 'https://www.sandbox.paypal.com/checkoutnow?token=ORDER-1']]], 201),
            'api-m.sandbox.paypal.com/v2/checkout/orders/ORDER-1/capture' => Http::response(['id' => 'ORDER-1', 'status' => 'COMPLETED', 'purchase_units' => [['payments' => ['captures' => [['id' => 'CAP-9', 'status' => 'COMPLETED', 'amount' => ['currency_code' => 'MYR', 'value' => '79.00']]]]]]], 201),
        ]);
        $base = "/api/v1/me/businesses/{$this->business->ulid}/invoices/{$this->number}";

        $url = $this->postJson("{$base}/checkout", ['method' => 'paypal'])->assertOk()->json('redirect_url');
        $this->assertSame('https://www.sandbox.paypal.com/checkoutnow?token=ORDER-1', $url);
        Http::assertSent(fn (HttpRequest $r) => str_ends_with($r->url(), '/v2/checkout/orders') && $r['purchase_units'][0]['amount'] === ['currency_code' => 'MYR', 'value' => '79.00']);
        $checkout = PaymentCheckout::firstOrFail();

        auth()->forgetGuards();
        $this->get("/api/v1/payments/paypal/return/{$checkout->ulid}?token=SOMEONE-ELSE")->assertRedirect(); // another order: ignored
        $this->assertSame(0, Payment::count());

        $this->get("/api/v1/payments/paypal/return/{$checkout->ulid}?token=ORDER-1")
            ->assertRedirect("https://cendolsatay.test/my-business/{$this->business->ulid}/invoices/{$this->number}?payment=paid");
        $this->get("/api/v1/payments/paypal/return/{$checkout->ulid}?token=ORDER-1")->assertRedirect(); // refresh: no second payment

        $payment = Payment::sole();
        $this->assertSame(['paypal', 'CAP-9', 7900, Payment::CONFIRMED], [$payment->method, $payment->reference, $payment->amount_sen, $payment->status]);
        $this->assertSame(Invoice::PAID, Invoice::where('number', $this->number)->value('status'));
    }

    public function test_cancelled_paypal_and_switched_off_payments(): void
    {
        Http::fake([
            'api-m.sandbox.paypal.com/v1/oauth2/token' => Http::response(['access_token' => 'tok']),
            'api-m.sandbox.paypal.com/v2/checkout/orders' => Http::response(['id' => 'ORDER-2', 'links' => [['rel' => 'payer-action', 'href' => 'https://www.sandbox.paypal.com/checkoutnow?token=ORDER-2']]], 201),
        ]);
        $base = "/api/v1/me/businesses/{$this->business->ulid}/invoices/{$this->number}";
        $this->postJson("{$base}/checkout", ['method' => 'paypal'])->assertOk();
        $checkout = PaymentCheckout::firstOrFail();
        $this->get("/api/v1/payments/paypal/cancel/{$checkout->ulid}")->assertRedirect("https://cendolsatay.test/my-business/{$this->business->ulid}/invoices/{$this->number}?payment=cancelled");
        $this->assertSame(PaymentCheckout::CANCELLED, $checkout->fresh()->status);
        $this->getJson($base)->assertJsonPath('data.can_pay', true); // an abandoned checkout never blocks the invoice

        app(SettingService::class)->update('payments', ['online_enabled' => false]);
        $this->getJson($base)->assertJsonPath('data.pay_online', []);
        $this->postJson("{$base}/checkout", ['method' => 'paypal'])->assertUnprocessable()->assertJsonPath('code', 'PAYMENT_METHOD_UNAVAILABLE');

        // only the business's own managers can pay its invoices online
        app(SettingService::class)->update('payments', ['online_enabled' => true]);
        Sanctum::actingAs(User::factory()->create(), ['*']);
        $this->postJson("{$base}/checkout", ['method' => 'paypal'])->assertForbidden();
    }

    private function paidCallback(string $txn): array
    {
        return $this->sign(['id' => 'zq0tm2wc', 'collection_id' => 'col123', 'paid' => 'true', 'state' => 'paid', 'amount' => '7900', 'paid_amount' => '7900', 'paid_at' => now()->format('Y-m-d H:i:s O'), 'transaction_id' => $txn]);
    }

    public function test_hourly_check_finds_a_missed_billplz_payment_and_expires_old_checkouts(): void
    {
        $this->fakeBillplz();
        Http::fake([
            'www.billplz-sandbox.com/api/v3/bills/zq0tm2wc' => Http::response(['id' => 'zq0tm2wc', 'paid' => true, 'state' => 'paid', 'paid_amount' => 7900, 'paid_at' => '2026-12-08T10:00:00.000+08:00']),
            'www.billplz-sandbox.com/api/v3/bills/old1' => Http::response(['id' => 'old1', 'paid' => false, 'state' => 'due', 'paid_amount' => 0]),
        ]);
        $base = "/api/v1/me/businesses/{$this->business->ulid}/invoices/{$this->number}";
        $this->postJson("{$base}/checkout", ['method' => 'card'])->assertOk();
        $checkout = PaymentCheckout::firstOrFail();
        $old = PaymentCheckout::create([
            'invoice_id' => $checkout->invoice_id, 'driver' => 'billplz', 'method' => 'card', 'amount_sen' => 7900,
            'status' => PaymentCheckout::OPEN, 'gateway_ref' => 'old1', 'return_path' => '/x',
        ]);
        $old->forceFill(['created_at' => now()->subDays(4)])->save();

        $payments = app(OnlinePayments::class);
        $this->assertSame(0, $payments->reconcile()); // the new one is too new to ask about: the payer may still be paying
        $this->assertSame(PaymentCheckout::EXPIRED, $old->fresh()->status);
        $this->assertSame(PaymentCheckout::OPEN, $checkout->fresh()->status);

        $this->travel(20)->minutes();
        $this->assertSame(1, $payments->reconcile()); // the callback never came, but Billplz has the money

        $this->assertSame([PaymentCheckout::PAID, 7900], [$checkout->fresh()->status, $checkout->fresh()->paid_sen]);
        $this->assertSame(Invoice::PAID, Invoice::where('number', $this->number)->value('status'));
        $this->assertSame(1, Payment::where('status', Payment::CONFIRMED)->count());
        $this->assertSame(0, $payments->reconcile()); // nothing left to ask about
    }

    public function test_money_on_a_voided_invoice_needs_review_and_only_approvers_resolve_it(): void
    {
        $this->fakeBillplz();
        $base = "/api/v1/me/businesses/{$this->business->ulid}/invoices/{$this->number}";
        $this->postJson("{$base}/checkout", ['method' => 'card'])->assertOk();
        $checkout = PaymentCheckout::firstOrFail();

        $admin = User::factory()->create();
        $admin->assignRole('admin');
        $admin->forceFill(['two_factor_secret' => 'JBSWY3DPEHPK3PXP', 'two_factor_confirmed_at' => now()])->save();
        app(BillingService::class)->void(Invoice::where('number', $this->number)->firstOrFail(), 'Ordered by mistake', $admin);

        auth()->forgetGuards();
        $this->post('/api/v1/payments/billplz/callback', $this->paidCallback('TX-2'))->assertOk();
        $this->assertSame(PaymentCheckout::REVIEW, $checkout->fresh()->status);
        $this->assertSame(0, Payment::count());

        $finance = User::factory()->create();
        $finance->assignRole('finance');
        Sanctum::actingAs($finance, ['*']);
        $this->getJson('/api/v1/admin/billing/sales-summary')->assertJsonPath('data.online_to_review', 1);
        $this->getJson('/api/v1/admin/billing/online-payments?filter[status]=review')
            ->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.status_label', 'Needs Review')
            ->assertJsonPath('data.0.paid_sen', 7900)
            ->assertJsonPath('data.0.can_recheck', false);
        $this->postJson("/api/v1/admin/billing/online-payments/{$checkout->ulid}/resolve", ['outcome' => 'refunded', 'note' => 'x'])->assertForbidden();

        // a fresh invoice for the same customer, so the money can go there
        Sanctum::actingAs($admin, ['*']);
        $voided = Invoice::where('number', $this->number)->value('ulid');
        $copy = $this->postJson("/api/v1/admin/billing/invoices/{$voided}/duplicate")->assertSuccessful()->json('data.id');
        $number = $this->postJson("/api/v1/admin/billing/invoices/{$copy}/issue")->assertSuccessful()->json('data.number');

        $url = "/api/v1/admin/billing/online-payments/{$checkout->ulid}/resolve";
        $this->postJson($url, ['outcome' => 'refunded'])->assertUnprocessable(); // a note is needed
        $this->postJson($url, ['outcome' => 'applied', 'invoice_number' => 'NOPE-1'])->assertUnprocessable();
        $this->postJson($url, ['outcome' => 'applied', 'invoice_number' => $this->number])->assertUnprocessable(); // the voided one
        $this->postJson($url, ['outcome' => 'applied', 'invoice_number' => $number])->assertOk()
            ->assertJsonPath('data.status', PaymentCheckout::RESOLVED)
            ->assertJsonPath('data.resolution', 'applied')
            ->assertJsonPath('data.payment.invoice_number', $number);
        $this->assertSame(Invoice::PAID, Invoice::where('number', $number)->value('status'));
        $this->postJson($url, ['outcome' => 'other', 'note' => 'again'])->assertUnprocessable()->assertJsonPath('code', 'CHECKOUT_NOT_IN_REVIEW');
        $this->getJson('/api/v1/admin/billing/sales-summary')->assertJsonPath('data.online_to_review', 0);

        // a late repeat of the callback for the settled checkout changes nothing
        auth()->forgetGuards();
        $this->post('/api/v1/payments/billplz/callback', $this->paidCallback('TX-2'))->assertOk();
        $this->assertSame(1, Payment::count());
    }

    public function test_staff_check_again_and_bulk_check(): void
    {
        $this->fakeBillplz();
        Http::fake(['www.billplz-sandbox.com/api/v3/bills/zq0tm2wc' => Http::sequence()
            ->push(['id' => 'zq0tm2wc', 'paid' => false, 'state' => 'due'])
            ->push(['id' => 'zq0tm2wc', 'paid' => true, 'state' => 'paid', 'paid_amount' => 7900, 'paid_at' => '2026-12-08T10:00:00.000+08:00'])]);
        $base = "/api/v1/me/businesses/{$this->business->ulid}/invoices/{$this->number}";
        $this->postJson("{$base}/checkout", ['method' => 'duitnow_qr'])->assertOk();
        $checkout = PaymentCheckout::firstOrFail();

        $finance = User::factory()->create();
        $finance->assignRole('finance');
        Sanctum::actingAs($finance, ['*']);
        $this->getJson("/api/v1/admin/billing/online-payments/{$checkout->ulid}")->assertOk()
            ->assertJsonPath('data.can_recheck', true)
            ->assertJsonPath('data.method_label', 'DuitNow QR');
        $this->postJson("/api/v1/admin/billing/online-payments/{$checkout->ulid}/recheck")->assertOk()
            ->assertJsonPath('message', 'Checked. The gateway has no payment for this yet.');
        $this->postJson('/api/v1/admin/billing/online-payments/bulk', ['action' => 'recheck', 'ids' => [$checkout->ulid]])->assertOk()->assertJsonPath('affected', 1);
        $this->assertSame(PaymentCheckout::PAID, $checkout->fresh()->status);
        $this->postJson("/api/v1/admin/billing/online-payments/{$checkout->ulid}/recheck")->assertUnprocessable(); // already paid

        Sanctum::actingAs($this->owner, ['*']);
        $this->getJson('/api/v1/admin/billing/online-payments')->assertForbidden();
    }
}
