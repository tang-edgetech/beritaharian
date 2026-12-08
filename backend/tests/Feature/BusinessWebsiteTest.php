<?php

namespace Tests\Feature;

use App\Models\Billing\Plan;
use App\Models\Billing\Subscription;
use App\Models\Directory\Business;
use App\Models\Site\BusinessSite;
use App\Models\User;
use App\Services\SettingService;
use Database\Seeders\DirectorySeeder;
use Database\Seeders\MonetisationSeeder;
use Database\Seeders\NewsSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Database\Seeders\WebsiteSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BusinessWebsiteTest extends TestCase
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
        $this->boss = User::factory()->create(['name' => 'Admin Aziz']);
        $this->boss->assignRole('admin');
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

    private function onPlan(string $slug, string $status = Subscription::ACTIVE): Subscription
    {
        $plan = Plan::where('slug', $slug)->firstOrFail();

        return Subscription::create([
            'business_id' => $this->business->id, 'plan_id' => $plan->id, 'status' => $status, 'price_sen' => $plan->price_sen,
            'interval' => 'month', 'current_period_start' => today()->subDays(3), 'current_period_end' => today()->addDays(27),
        ]);
    }

    /** Hero, about, offerings, hours and contact switched on; the rest off. */
    private function sections(int $on = 5, array $extra = []): array
    {
        $keys = ['hero', 'about', 'offerings', 'hours', 'contact', 'gallery', 'promotions', 'reviews', 'faq'];

        return array_map(fn ($key, $i) => [
            'key' => $key,
            'on' => $i < $on,
            'page' => 'home',
            'data' => array_replace(match ($key) {
                'hero' => ['tagline' => ['en' => 'Best kopi in Jonker', 'ms' => 'Kopi terbaik di Jonker'], 'button' => 'whatsapp'],
                'about' => ['body' => ['en' => 'Family kopitiam since 1972.']],
                'offerings' => ['heading' => ['en' => 'Menu'], 'items' => [['name' => ['en' => 'Kopi O'], 'price' => 'RM 2.50']]],
                default => [],
            }, $extra[$key] ?? []),
        ], $keys, array_keys($keys));
    }

    private function url(string $path = ''): string
    {
        return "/api/v1/me/businesses/{$this->business->ulid}/site{$path}";
    }

    public function test_free_plan_can_prepare_a_draft_but_needs_a_website_plan_to_send_it(): void
    {
        Sanctum::actingAs($this->owner, ['*']);
        $start = $this->getJson($this->url())->assertOk()
            ->assertJsonPath('data.site', null)
            ->assertJsonPath('data.limits.website', false)
            ->assertJsonPath('data.custom_layout_from', 'RM 300.00');
        $this->assertCount(4, $start->json('data.templates'));
        $this->assertSame([true, true, false, false], array_column($start->json('data.templates'), 'available'));

        $this->putJson($this->url(), ['template' => 'warung', 'sections' => $this->sections()])->assertOk()
            ->assertJsonPath('data.state', 'draft')
            ->assertJsonPath('data.color', 'satay')
            ->assertJsonPath('problems.0', 'Your plan doesn’t include a website yet. Choose a plan with a website to publish it.');

        $this->postJson($this->url('/submit'))->assertStatus(422)->assertJsonPath('code', 'SITE_OVER_PLAN');
        $this->getJson("/api/v1/public/sites/{$this->business->slug}")->assertNotFound();
    }

    public function test_basic_plan_limits_then_review_publish_and_public_page(): void
    {
        $this->onPlan('basic');
        Sanctum::actingAs($this->owner, ['*']);

        // too many sections for Basic (5), and a template that needs a higher plan
        $over = $this->putJson($this->url(), ['template' => 'servis', 'color' => 'laut', 'sections' => $this->sections(6)])->assertOk()->json('problems');
        $this->assertCount(2, $over);
        $this->assertStringContainsString('needs a higher plan', $over[0]);
        $this->assertStringContainsString('up to 5 sections; 6 are switched on', $over[1]);
        $this->postJson($this->url('/submit'))->assertStatus(422);

        // a starter template and five sections fit; the colour falls back to the template's own
        $this->putJson($this->url(), ['template' => 'warung', 'color' => 'laut', 'sections' => $this->sections(5)])->assertOk()
            ->assertJsonPath('problems', [])->assertJsonPath('data.color', 'satay')->assertJsonPath('data.sections.0.key', 'hero');
        $this->postJson($this->url('/submit'))->assertOk()->assertJsonPath('data.state', 'in_review');
        $this->getJson("/api/v1/public/sites/{$this->business->slug}")->assertNotFound();

        // staff see it waiting and publish it
        Sanctum::actingAs($this->boss, ['*']);
        $list = $this->getJson('/api/v1/admin/directory/sites?filter[state]=in_review')->assertOk()->assertJsonPath('meta.in_review', 1);
        $id = $list->json('data.0.id');
        $this->assertSame('Basic', $list->json('data.0.plan.name'));
        $this->postJson("/api/v1/admin/directory/sites/{$id}/approve")->assertOk()->assertJsonPath('data.state', 'live');

        // the public page: English by default, Malay with a fallback to English where nothing was written
        $page = $this->getJson("/api/v1/public/sites/{$this->business->slug}")->assertOk()
            ->assertJsonPath('data.template', 'warung')
            ->assertJsonPath('data.place.name', 'Kedai Kopi Ujian')
            ->assertJsonPath('data.pages.0.key', 'home')
            ->assertJsonPath('data.pages.0.sections.0.tagline', 'Best kopi in Jonker')
            ->assertJsonPath('data.pages.0.sections.2.items.0.price', 'RM 2.50');
        $this->assertCount(5, $page->json('data.pages.0.sections'));
        $this->getJson("/api/v1/public/sites/{$this->business->slug}", ['X-Locale' => 'ms'])->assertOk()
            ->assertJsonPath('data.pages.0.sections.0.tagline', 'Kopi terbaik di Jonker')
            ->assertJsonPath('data.pages.0.sections.1.body', 'Family kopitiam since 1972.');
        $this->postJson("/api/v1/public/sites/{$this->business->slug}/view")->assertNoContent();
        $this->assertSame(1, BusinessSite::first()->views);

        // later edits stay in the draft until staff approve them again
        Sanctum::actingAs($this->owner, ['*']);
        $this->putJson($this->url(), ['template' => 'warung', 'sections' => $this->sections(5, ['hero' => ['tagline' => ['en' => 'New tagline']]])])->assertOk();
        $this->getJson("/api/v1/public/sites/{$this->business->slug}")->assertJsonPath('data.pages.0.sections.0.tagline', 'Best kopi in Jonker');

        // ...but the owner's Preview shows the draft, drawn the same way readers will see it
        $this->getJson($this->url('/preview'))->assertOk()
            ->assertJsonPath('data.pages.0.sections.0.tagline', 'New tagline')
            ->assertJsonPath('data.published_at', null)
            ->assertJsonPath('data.place.name', 'Kedai Kopi Ujian');

        // the place page knows there is a website to link to
        $this->getJson("/api/v1/public/places/{$this->business->slug}")->assertOk()->assertJsonPath('data.has_website', true);

        // nobody else can preview it
        Sanctum::actingAs(User::factory()->create(), ['*']);
        $this->getJson($this->url('/preview'))->assertForbidden();
    }

    public function test_website_stats_count_visits_taps_and_sections_by_day(): void
    {
        $this->onPlan('basic');
        Sanctum::actingAs($this->owner, ['*']);
        $this->putJson($this->url(), ['template' => 'warung', 'sections' => $this->sections(5)])->assertOk();
        $this->postJson($this->url('/submit'))->assertOk();
        Sanctum::actingAs($this->boss, ['*']);
        $id = $this->getJson('/api/v1/admin/directory/sites?filter[state]=in_review')->json('data.0.id');
        $this->postJson("/api/v1/admin/directory/sites/{$id}/approve")->assertOk();

        $slug = $this->business->slug;
        $this->travel(-1)->days();
        $this->postJson("/api/v1/public/sites/{$slug}/view")->assertNoContent();
        $this->travelBack();
        $this->postJson("/api/v1/public/sites/{$slug}/view")->assertNoContent();
        $this->postJson("/api/v1/public/sites/{$slug}/view")->assertNoContent();
        $this->postJson("/api/v1/public/sites/{$slug}/tap", ['kind' => 'whatsapp'])->assertNoContent();
        $this->postJson("/api/v1/public/sites/{$slug}/tap", ['kind' => 'directions'])->assertNoContent();
        $this->postJson("/api/v1/public/sites/{$slug}/tap", ['kind' => 'fax'])->assertUnprocessable();
        // unknown names and the banner (seen on every visit) are ignored; repeats in one visit count once
        $this->postJson("/api/v1/public/sites/{$slug}/sections", ['sections' => ['about', 'about', 'hours', 'hero', 'secret']])->assertNoContent();
        $this->postJson("/api/v1/public/sites/{$slug}/sections", ['sections' => ['about']])->assertNoContent();

        // the owner sees it in the Stats tab, even on a plan without the page-stats perk
        Sanctum::actingAs($this->owner, ['*']);
        $site = $this->getJson("/api/v1/me/businesses/{$this->business->getRouteKey()}/stats")->assertOk()->json('data.website');
        $this->assertSame(['visits' => 3, 'whatsapp' => 1, 'calls' => 0, 'directions' => 1], $site['totals']);
        $this->assertCount(30, $site['daily']);
        $this->assertSame(2, $site['daily'][29]['visits']);
        $this->assertSame(1, $site['daily'][28]['visits']);
        $this->assertSame(['about', 'hours'], array_column($site['sections'], 'key'));
        $this->assertSame(2, $site['sections'][0]['views']);
        $this->assertSame(67, $site['sections'][0]['percent']);

        // staff can look at a week, a month or three months
        Sanctum::actingAs($this->boss, ['*']);
        $this->getJson("/api/v1/admin/directory/sites/{$id}/stats?days=7")->assertOk()
            ->assertJsonPath('data.totals.visits', 3)->assertJsonCount(7, 'data.daily');
        Sanctum::actingAs($this->owner, ['*']);
        $this->getJson("/api/v1/admin/directory/sites/{$id}/stats")->assertForbidden();
    }

    public function test_only_the_places_own_photos_can_be_used(): void
    {
        $this->onPlan('pro');
        Sanctum::actingAs($this->owner, ['*']);
        $photo = $this->post("/api/v1/me/businesses/{$this->business->ulid}/photos", ['photo' => UploadedFile::fake()->image('shop.jpg', 1200, 800), 'collection' => 'gallery'], ['Accept' => 'application/json'])
            ->assertCreated()->json('data.id');
        $this->assertNotNull($photo);

        $this->putJson($this->url(), ['template' => 'kedai', 'sections' => $this->sections(5, ['hero' => ['image' => 'not-our-photo']])])
            ->assertStatus(422)->assertJsonPath('code', 'PHOTO_NOT_OWN');
        $this->putJson($this->url(), ['template' => 'kedai', 'sections' => $this->sections(5, ['hero' => ['image' => $photo]])])
            ->assertOk()->assertJsonPath('data.sections.0.data.image', $photo);
    }

    public function test_staff_reject_suspend_restore_and_a_lapsed_plan_takes_the_site_offline(): void
    {
        $subscription = $this->onPlan('basic');
        Sanctum::actingAs($this->owner, ['*']);
        $this->putJson($this->url(), ['template' => 'kedai', 'sections' => $this->sections(5)])->assertOk();
        $this->postJson($this->url('/submit'))->assertOk();
        $site = BusinessSite::first();

        Sanctum::actingAs($this->boss, ['*']);
        $this->postJson("/api/v1/admin/directory/sites/{$site->ulid}/reject")->assertStatus(422)->assertJsonValidationErrors('note');
        $this->postJson("/api/v1/admin/directory/sites/{$site->ulid}/reject", ['note' => 'Please add your opening hours.'])->assertOk()
            ->assertJsonPath('data.state', 'rejected');

        Sanctum::actingAs($this->owner, ['*']);
        $this->getJson($this->url())->assertJsonPath('data.site.review_note', 'Please add your opening hours.');
        $this->postJson($this->url('/submit'))->assertOk();

        Sanctum::actingAs($this->boss, ['*']);
        $this->postJson('/api/v1/admin/directory/sites/bulk', ['action' => 'approve', 'ids' => [$site->ulid]])->assertOk()->assertJsonPath('message', '1 website published.');
        $this->getJson("/api/v1/public/sites/{$this->business->slug}")->assertOk();

        $this->postJson("/api/v1/admin/directory/sites/{$site->ulid}/suspend", ['note' => 'Misleading prices.'])->assertOk()->assertJsonPath('data.state', 'suspended');
        $this->getJson("/api/v1/public/sites/{$this->business->slug}")->assertNotFound();
        Sanctum::actingAs($this->owner, ['*']);
        $this->postJson($this->url('/submit'))->assertStatus(422)->assertJsonPath('code', 'SITE_SUSPENDED');

        Sanctum::actingAs($this->boss, ['*']);
        $this->postJson("/api/v1/admin/directory/sites/{$site->ulid}/restore")->assertOk()->assertJsonPath('data.state', 'live');
        $this->getJson("/api/v1/public/sites/{$this->business->slug}")->assertOk();

        // past due keeps it up through the grace period; expired takes it down
        $subscription->update(['status' => Subscription::PAST_DUE]);
        $this->getJson("/api/v1/public/sites/{$this->business->slug}")->assertOk();
        $subscription->update(['status' => Subscription::EXPIRED]);
        $this->getJson("/api/v1/public/sites/{$this->business->slug}")->assertNotFound();
        $this->getJson("/api/v1/admin/directory/sites/{$site->ulid}")->assertJsonPath('data.state', 'offline');
    }

    public function test_staff_build_a_custom_site_for_a_client_and_manage_templates_and_prices(): void
    {
        Sanctum::actingAs($this->boss, ['*']);
        // custom layout: plan limits don't apply, published straight away (the plan still needs a website)
        $this->onPlan('basic');
        $this->postJson('/api/v1/admin/directory/sites', [
            'business_slug' => $this->business->slug, 'template' => 'venue', 'sections' => $this->sections(9), 'is_custom' => true, 'publish' => true,
        ])->assertCreated()->assertJsonPath('data.state', 'live')->assertJsonPath('data.is_custom', true);
        $this->getJson("/api/v1/public/sites/{$this->business->slug}")->assertOk()->assertJsonPath('data.template', 'venue');
        $this->postJson('/api/v1/admin/directory/sites', ['business_slug' => $this->business->slug, 'template' => 'kedai'])->assertStatus(422)->assertJsonPath('code', 'SITE_EXISTS');

        // templates: add one, switch it off, can't delete one in use
        $this->postJson('/api/v1/admin/directory/site-templates', ['key' => 'klinik', 'name' => 'Klinik', 'sections' => ['about', 'hours', 'contact'], 'colors' => ['laut']])
            ->assertCreated()->assertJsonPath('data.sections.0', 'hero');
        $this->putJson('/api/v1/admin/directory/site-templates/klinik', ['name' => 'Klinik', 'sections' => ['hero', 'about'], 'colors' => ['laut'], 'is_active' => false])
            ->assertOk()->assertJsonPath('data.is_active', false);
        $this->deleteJson('/api/v1/admin/directory/site-templates/venue')->assertStatus(422)->assertJsonPath('code', 'TEMPLATE_IN_USE');
        $this->deleteJson('/api/v1/admin/directory/site-templates/klinik')->assertOk();

        // prices and website perks are set per plan, and the day rate follows the price
        $this->getJson('/api/v1/admin/billing/plans/basic')->assertOk()->assertJsonPath('data.price_per_day', 'RM 0.97');
        $this->putJson('/api/v1/admin/billing/plans/basic', [
            'name' => 'Basic', 'price' => 30, 'interval' => 'month',
            'features' => ['max_photos' => 12, 'badge' => true, 'website' => true, 'site_sections' => 6, 'site_pages' => 1, 'featured_tier' => 1],
        ])->assertOk()->assertJsonPath('data.price_per_day', 'RM 1.00')->assertJsonPath('data.features.site_sections', 6)->assertJsonPath('data.features.featured_tier', 1);
        $this->putJson('/api/v1/admin/settings/billing', ['site_custom_layout_price' => 450] + app(SettingService::class)->group('billing'))->assertOk();

        Sanctum::actingAs($this->owner, ['*']);
        $this->getJson($this->url())->assertJsonPath('data.custom_layout_from', 'RM 450.00')->assertJsonPath('data.limits.sections', 6);
    }
}
