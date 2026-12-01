<?php

namespace Tests\Feature;

use App\Models\Billing\Invoice;
use App\Models\Billing\Payment;
use App\Models\Billing\Placement;
use App\Models\Billing\Subscription;
use App\Models\Directory\Business;
use App\Models\User;
use App\Notifications\InvoiceIssuedNotification;
use App\Services\Billing\InvoiceReminders;
use App\Services\Billing\SubscriptionService;
use Database\Seeders\DirectorySeeder;
use Database\Seeders\MonetisationSeeder;
use Database\Seeders\NewsSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MonetisationTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;

    private User $boss;

    private User $moderator;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RolesAndPermissionsSeeder::class, NewsSeeder::class, DirectorySeeder::class, MonetisationSeeder::class]);
        Storage::fake('local');
        Storage::fake('media');
        Notification::fake();
        $this->owner = User::factory()->create(['name' => 'Owner Ong']);
        $this->boss = User::factory()->create(['name' => 'Admin Aziz']);
        $this->boss->assignRole('admin');
        $this->boss->forceFill(['two_factor_secret' => 'JBSWY3DPEHPK3PXP', 'two_factor_confirmed_at' => now()])->save();
        $this->moderator = User::factory()->create();
        $this->moderator->assignRole('moderator');
    }

    private function business(string $name = 'Kopitiam Ujian', ?User $owner = null): Business
    {
        Sanctum::actingAs($this->moderator, ['*']);
        $id = $this->postJson('/api/v1/admin/directory/businesses', [
            'sector' => 'food-drink',
            'name' => $name,
            'locations' => [['address' => '1 Jalan Hang Jebat', 'area' => 'jonker-street', 'latitude' => 2.1953, 'longitude' => 102.2471, 'hours' => []]],
        ])->assertCreated()->json('data.id');
        $business = Business::where('ulid', $id)->first();
        $business->members()->attach(($owner ?? $this->owner)->id, ['role' => 'owner']);

        return $business;
    }

    /** Owner uploads a slip, an admin confirms it. */
    private function payInFull(Business $business, string $number): void
    {
        Sanctum::actingAs($this->owner, ['*']);
        $invoice = Invoice::where('number', $number)->first();
        $this->post("/api/v1/me/businesses/{$business->ulid}/invoices/{$number}/payments", [
            'slip' => UploadedFile::fake()->image('slip.jpg'),
            'amount' => $invoice->total_sen / 100,
            'paid_on' => today()->toDateString(),
            'reference' => 'DuitNow 123',
        ], ['Accept' => 'application/json'])->assertCreated()->assertJsonPath('data.payments.0.status_label', 'Being checked');

        Sanctum::actingAs($this->boss, ['*']);
        $payment = Payment::where('invoice_id', $invoice->id)->latest('id')->first();
        $this->postJson("/api/v1/admin/billing/payments/{$payment->ulid}/confirm")->assertOk();
    }

    public function test_owner_orders_a_plan_pays_by_slip_and_gets_the_perks(): void
    {
        $business = $this->business();
        Sanctum::actingAs($this->owner, ['*']);
        $this->getJson("/api/v1/me/businesses/{$business->ulid}/plan")->assertOk()->assertJsonPath('data.current_plan.slug', 'free');

        $order = $this->postJson("/api/v1/me/businesses/{$business->ulid}/plan", ['plan' => 'pro'])->assertCreated()->json('data');
        $this->assertSame('pending', $order['status']);
        $number = $order['invoice']['number'];
        $this->assertSame('RM 79.00', $order['invoice']['total']);
        Notification::assertSentOnDemand(InvoiceIssuedNotification::class);

        // a second order waits for the first
        $this->postJson("/api/v1/me/businesses/{$business->ulid}/plan", ['plan' => 'basic'])->assertUnprocessable()->assertJsonPath('code', 'ORDER_WAITING');

        // the owner sees the invoice with how to pay
        $this->getJson("/api/v1/me/businesses/{$business->ulid}/invoices/{$number}")->assertOk()
            ->assertJsonPath('data.can_pay', true)->assertJsonPath('data.pay_options.0.driver', 'manual')->assertJsonPath('data.pay_options.0.reference', $number);

        $this->payInFull($business, $number);

        $subscription = Subscription::first();
        $this->assertSame('active', $subscription->status);
        $this->assertSame(today()->toDateString(), $subscription->current_period_start->toDateString());
        $this->assertSame(today()->addMonthNoOverflow()->subDay()->toDateString(), $subscription->current_period_end->toDateString());
        $this->assertSame('pro', $business->fresh()->currentPlan()->slug);

        // perks: badge on the public card, page stats
        $this->getJson('/api/v1/public/places')->assertOk()->assertJsonPath('data.0.is_supporter', true);
        $this->postJson("/api/v1/public/places/{$business->slug}/view")->assertOk();
        Sanctum::actingAs($this->owner, ['*']);
        $this->getJson("/api/v1/me/businesses/{$business->ulid}/stats")->assertJsonPath('data.available', true)->assertJsonPath('data.totals.views', 1);
    }

    public function test_free_listings_are_held_to_the_photo_limit_and_strangers_cannot_order(): void
    {
        $business = $this->business();
        Sanctum::actingAs($this->owner, ['*']);
        for ($i = 0; $i < 6; $i++) {
            $this->post("/api/v1/me/businesses/{$business->ulid}/photos", ['photo' => UploadedFile::fake()->image("p{$i}.jpg"), 'collection' => 'gallery'], ['Accept' => 'application/json'])->assertCreated();
        }
        $this->post("/api/v1/me/businesses/{$business->ulid}/photos", ['photo' => UploadedFile::fake()->image('p7.jpg'), 'collection' => 'gallery'], ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonPath('code', 'PLAN_PHOTO_LIMIT');
        $this->getJson("/api/v1/me/businesses/{$business->ulid}/stats")->assertJsonPath('data.available', false);

        Sanctum::actingAs(User::factory()->create(), ['*']);
        $this->postJson("/api/v1/me/businesses/{$business->ulid}/plan", ['plan' => 'pro'])->assertForbidden();
    }

    public function test_promotion_is_checked_invoiced_paid_and_shown_as_sponsored(): void
    {
        $business = $this->business();
        $start = today()->addDays(2)->toDateString();
        $end = today()->addDays(4)->toDateString();
        Sanctum::actingAs($this->owner, ['*']);

        $this->postJson("/api/v1/me/businesses/{$business->ulid}/promotions/quote", ['slot' => 'home_top', 'starts_on' => today()->toDateString(), 'ends_on' => $end])
            ->assertOk()->assertJsonPath('data.available', false);
        $this->postJson("/api/v1/me/businesses/{$business->ulid}/promotions/quote", ['slot' => 'home_top', 'starts_on' => $start, 'ends_on' => $end])
            ->assertOk()->assertJsonPath('data.days', 3)->assertJsonPath('data.total', 'RM 120.00');
        $booking = $this->postJson("/api/v1/me/businesses/{$business->ulid}/promotions", ['slot' => 'home_top', 'starts_on' => $start, 'ends_on' => $end, 'headline' => 'Fresh kaya toast every morning'])
            ->assertCreated()->assertJsonPath('data.status_label', 'Being checked')->json('data');

        // the slot takes two bookings a day; a third is turned away
        $second = $this->business('Second Place');
        $third = $this->business('Third Place');
        Sanctum::actingAs($this->owner, ['*']);
        $this->postJson("/api/v1/me/businesses/{$second->ulid}/promotions", ['slot' => 'home_top', 'starts_on' => $start, 'ends_on' => $start])->assertCreated();
        $this->postJson("/api/v1/me/businesses/{$third->ulid}/promotions", ['slot' => 'home_top', 'starts_on' => $start, 'ends_on' => $start])
            ->assertUnprocessable()->assertJsonPath('code', 'NOT_AVAILABLE');

        Sanctum::actingAs($this->moderator, ['*']);
        $this->getJson('/api/v1/admin/billing/placements?filter[queue]=review')->assertOk()->assertJsonCount(2, 'data');
        $approved = $this->postJson("/api/v1/admin/billing/placements/{$booking['id']}/decide", ['action' => 'approve'])->assertOk()->json('data');
        $this->assertSame('awaiting_payment', $approved['status']);

        $this->payInFull($business, $approved['invoice']['number']);
        $this->assertSame(Placement::SCHEDULED, Placement::where('ulid', $booking['id'])->value('status'));

        // shows only on its dates
        $this->getJson('/api/v1/public/sponsored?slot=home_top')->assertOk()->assertJsonCount(0, 'data');
        $this->travel(2)->days();
        $this->getJson('/api/v1/public/sponsored?slot=home_top')->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.headline', 'Fresh kaya toast every morning')->assertJsonPath('data.0.place.slug', $business->slug);
        $this->postJson("/api/v1/public/sponsored/{$booking['id']}/click")->assertOk();
        $this->assertSame(1, Placement::where('ulid', $booking['id'])->value('clicks'));
    }

    public function test_rejected_and_cancelled_bookings_void_their_invoices(): void
    {
        $business = $this->business();
        Sanctum::actingAs($this->owner, ['*']);
        $make = fn () => $this->postJson("/api/v1/me/businesses/{$business->ulid}/promotions", ['slot' => 'shoutout_strip', 'starts_on' => today()->addDay()->toDateString(), 'ends_on' => today()->addDays(2)->toDateString(), 'headline' => 'Grand opening!'])->json('data.id');
        $first = $make();
        $second = $make();

        Sanctum::actingAs($this->moderator, ['*']);
        $this->postJson("/api/v1/admin/billing/placements/{$first}/decide", ['action' => 'reject'])->assertUnprocessable();
        $this->postJson("/api/v1/admin/billing/placements/{$first}/decide", ['action' => 'reject', 'reason' => 'Please say what is opening.'])->assertOk();
        $invoice = $this->postJson("/api/v1/admin/billing/placements/{$second}/decide", ['action' => 'approve'])->json('data.invoice.number');

        Sanctum::actingAs($this->owner, ['*']);
        $this->postJson("/api/v1/me/businesses/{$business->ulid}/promotions/{$second}/cancel")->assertOk();
        $this->assertSame(Invoice::VOID, Invoice::where('number', $invoice)->value('status'));
        $this->getJson("/api/v1/me/businesses/{$business->ulid}/promotions")
            ->assertJsonPath('data.bookings.1.review_note', 'Please say what is opening.');
    }

    public function test_renewal_invoice_then_past_due_then_expired(): void
    {
        $business = $this->business();
        Sanctum::actingAs($this->owner, ['*']);
        $number = $this->postJson("/api/v1/me/businesses/{$business->ulid}/plan", ['plan' => 'basic'])->json('data.invoice.number');
        $this->payInFull($business, $number);
        $service = app(SubscriptionService::class);
        $subscription = Subscription::first();
        $end = $subscription->current_period_end;

        $this->travelTo($end->copy()->subDays(10));
        $this->assertSame(0, $service->daily($this->boss)['renewals']);
        $this->travelTo($end->copy()->subDays(6));
        $this->assertSame(1, $service->daily($this->boss)['renewals']);
        $this->assertSame(0, $service->daily($this->boss)['renewals']); // only once
        $renewal = $subscription->fresh()->invoice;
        $this->assertNotSame($number, $renewal->number);

        $this->travelTo($end->copy()->addDay());
        $this->assertSame(1, $service->daily($this->boss)['past_due']);
        $this->assertSame('basic', $business->fresh()->currentPlan()->slug); // perks kept during grace

        // overdue reminder goes out
        $this->travelTo($renewal->due_date->copy()->addDays(3));
        $this->assertSame(1, app(InvoiceReminders::class)->send());
        $this->assertSame(0, app(InvoiceReminders::class)->send());

        $this->travelTo($end->copy()->addDays(9));
        $this->assertSame(1, $service->daily($this->boss)['ended']);
        $this->assertSame(Subscription::EXPIRED, $subscription->fresh()->status);
        $this->assertSame(Invoice::VOID, $renewal->fresh()->status);
        $this->assertSame('free', $business->fresh()->currentPlan()->slug);
    }

    public function test_paid_renewal_extends_the_period(): void
    {
        $business = $this->business();
        Sanctum::actingAs($this->owner, ['*']);
        $this->payInFull($business, $this->postJson("/api/v1/me/businesses/{$business->ulid}/plan", ['plan' => 'basic'])->json('data.invoice.number'));
        $subscription = Subscription::first();
        $end = $subscription->current_period_end;
        $this->travelTo($end->copy()->subDays(5));
        app(SubscriptionService::class)->daily($this->boss);
        $this->payInFull($business, $subscription->fresh()->invoice->number);
        $this->assertSame($end->copy()->addDay()->addMonthNoOverflow()->subDay()->toDateString(), $subscription->fresh()->current_period_end->toDateString());
    }

    public function test_plan_admin_rules(): void
    {
        Sanctum::actingAs($this->boss, ['*']);
        $this->deleteJson('/api/v1/admin/billing/plans/free')->assertUnprocessable()->assertJsonPath('code', 'PLAN_DEFAULT');
        $this->postJson('/api/v1/admin/billing/plans', ['name' => 'Gold', 'price' => 10, 'interval' => 'month', 'is_default' => true])
            ->assertUnprocessable()->assertJsonPath('code', 'DEFAULT_NOT_FREE');
        $this->postJson('/api/v1/admin/billing/plans', ['name' => 'Gold', 'price' => 149.5, 'interval' => 'year', 'features' => ['max_photos' => 25, 'badge' => true]])
            ->assertCreated()->assertJsonPath('data.price_sen', 14950)->assertJsonPath('data.features.max_photos', 25)->assertJsonPath('data.features.stats', false);
        $this->getJson('/api/v1/admin/billing/sales-summary')->assertOk()->assertJsonPath('data.bookings_to_check', 0);

        Sanctum::actingAs($this->moderator, ['*']);
        $this->postJson('/api/v1/admin/billing/plans', ['name' => 'Nope', 'price' => 1, 'interval' => 'month'])->assertForbidden();
    }
}
