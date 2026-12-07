<?php

namespace Tests\Feature;

use App\Models\Billing\Invoice;
use App\Models\Directory\Business;
use App\Models\Site\SiteLayoutRequest;
use App\Models\User;
use Database\Seeders\DirectorySeeder;
use Database\Seeders\MonetisationSeeder;
use Database\Seeders\NewsSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Database\Seeders\WebsiteSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Admin › Websites: custom layout requests from ask to quote to paid to done, the review payload and menu counts. */
class WebsiteAdminTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;

    private User $boss;

    private Business $business;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RolesAndPermissionsSeeder::class, NewsSeeder::class, DirectorySeeder::class, MonetisationSeeder::class, WebsiteSeeder::class]);
        Storage::fake('local');
        Storage::fake('media');
        Notification::fake();
        $this->owner = User::factory()->create(['name' => 'Owner Ong']);
        $this->boss = User::factory()->create(['name' => 'Super Siti']);
        $this->boss->assignRole('super-admin');
        $this->boss->forceFill(['two_factor_secret' => 'JBSWY3DPEHPK3PXP', 'two_factor_confirmed_at' => now()])->save();

        Sanctum::actingAs($this->boss, ['*']);
        $id = $this->postJson('/api/v1/admin/directory/businesses', [
            'sector' => 'food-drink',
            'name' => 'Kedai Kopi Ujian',
            'locations' => [['address' => '1 Jalan Hang Jebat', 'area' => 'jonker-street', 'latitude' => 2.1953, 'longitude' => 102.2471, 'hours' => []]],
        ])->assertCreated()->json('data.id');
        $this->business = Business::where('ulid', $id)->first();
        $this->business->members()->attach($this->owner->id, ['role' => 'owner']);
    }

    private function ownerUrl(string $path = ''): string
    {
        return "/api/v1/me/businesses/{$this->business->ulid}/site{$path}";
    }

    public function test_a_custom_layout_request_goes_from_quote_to_paid_to_done(): void
    {
        // the owner asks; a second open request is refused
        Sanctum::actingAs($this->owner, ['*']);
        $this->postJson($this->ownerUrl('/layout-request'), ['message' => 'short'])->assertUnprocessable()->assertJsonValidationErrors('message');
        $this->postJson($this->ownerUrl('/layout-request'), ['message' => 'A wedding-hall style page with a big gallery and package table.'])
            ->assertCreated()->assertJsonPath('data.status', 'new');
        $this->postJson($this->ownerUrl('/layout-request'), ['message' => 'Another one, please, with more detail here.'])->assertStatus(422);
        $this->getJson($this->ownerUrl())->assertOk()->assertJsonPath('data.layout_request.status', 'new');

        // staff see it in the queue and the menu count
        Sanctum::actingAs($this->boss, ['*']);
        $this->getJson('/api/v1/admin/directory/summary')->assertJsonPath('data.layout_requests', 1);
        $id = $this->getJson('/api/v1/admin/directory/site-requests?filter[status]=open')->assertOk()
            ->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.business.name', 'Kedai Kopi Ujian')->json('data.0.id');

        // it can't be marked done while the quote is unpaid
        $this->postJson("/api/v1/admin/directory/site-requests/{$id}/quote", ['amount' => 0])->assertUnprocessable()->assertJsonValidationErrors(['amount', 'description']);
        $quoted = $this->postJson("/api/v1/admin/directory/site-requests/{$id}/quote", ['amount' => 450, 'description' => 'Custom website layout: wedding hall'])
            ->assertOk()->assertJsonPath('data.status', 'quoted')->assertJsonPath('data.quote_sen', 45000);
        $invoiceId = $quoted->json('data.invoice.id');
        $this->assertSame(Invoice::ISSUED, Invoice::where('ulid', $invoiceId)->value('status'));
        $this->postJson("/api/v1/admin/directory/site-requests/{$id}/done")->assertStatus(422);

        // paying the invoice moves it to "paid"; staff build it and close it
        $this->postJson("/api/v1/admin/billing/invoices/{$invoiceId}/payments", ['kind' => 'payment', 'method' => 'bank_transfer', 'amount' => 450, 'paid_on' => today()->toDateString(), 'confirm' => true])->assertCreated();
        $this->assertSame(SiteLayoutRequest::PAID, SiteLayoutRequest::first()->status);
        $this->getJson('/api/v1/admin/directory/summary')->assertJsonPath('data.layout_requests', 1);

        $this->postJson("/api/v1/admin/directory/site-requests/{$id}/done", ['note' => 'Built and published.'])->assertOk()->assertJsonPath('data.status', 'done');
        $this->getJson('/api/v1/admin/directory/summary')->assertJsonPath('data.layout_requests', 0);

        // the owner sees the outcome and can ask again
        Sanctum::actingAs($this->owner, ['*']);
        $this->getJson($this->ownerUrl())->assertJsonPath('data.layout_request.status', 'done')->assertJsonMissingPath('data.layout_request.handled_by');
        $this->postJson($this->ownerUrl('/layout-request'), ['message' => 'Now a seasonal page for Chinese New Year, please.'])->assertCreated();
    }

    public function test_declining_voids_an_unpaid_quote_and_bulk_actions_skip_what_they_cannot_do(): void
    {
        Sanctum::actingAs($this->owner, ['*']);
        $this->postJson($this->ownerUrl('/layout-request'), ['message' => 'Something fancy with animations everywhere.'])->assertCreated();

        Sanctum::actingAs($this->boss, ['*']);
        $request = SiteLayoutRequest::first();
        $invoiceId = $this->postJson("/api/v1/admin/directory/site-requests/{$request->ulid}/quote", ['amount' => 900, 'description' => 'Custom layout'])->json('data.invoice.id');
        $this->postJson("/api/v1/admin/directory/site-requests/{$request->ulid}/decline")->assertUnprocessable()->assertJsonValidationErrors('note');
        $this->postJson("/api/v1/admin/directory/site-requests/{$request->ulid}/decline", ['note' => 'Our templates cannot run animations.'])->assertOk()->assertJsonPath('data.status', 'declined');
        $this->assertSame(Invoice::VOID, Invoice::where('ulid', $invoiceId)->value('status'));

        // the declined one (with a voided invoice) can be deleted; bulk decline skips closed ones
        $this->postJson('/api/v1/admin/directory/site-requests/bulk', ['action' => 'decline', 'ids' => [$request->ulid], 'note' => 'No'])
            ->assertOk()->assertJsonPath('message', '0 requests declined. 1 was skipped because it was already paid or closed.');
        $this->postJson('/api/v1/admin/directory/site-requests/bulk', ['action' => 'delete', 'ids' => [$request->ulid]])->assertOk()->assertJsonPath('message', '1 request deleted.');
    }

    public function test_the_review_screen_gets_photos_and_the_menu_counts_websites_waiting(): void
    {
        Sanctum::actingAs($this->boss, ['*']);
        $site = $this->postJson('/api/v1/admin/directory/sites', ['business_slug' => $this->business->slug, 'template' => 'warung'])->assertCreated()->json('data.id');
        $this->getJson("/api/v1/admin/directory/sites/{$site}")->assertOk()->assertJsonPath('data.media', [])->assertJsonStructure(['data' => ['pending', 'published', 'sections', 'problems'], 'schema']);
        $this->getJson('/api/v1/admin/directory/summary')->assertJsonPath('data.websites_to_review', 0);

        // people without sites.manage get nothing
        Sanctum::actingAs($this->owner, ['*']);
        $this->getJson('/api/v1/admin/directory/site-requests')->assertForbidden();
    }
}
