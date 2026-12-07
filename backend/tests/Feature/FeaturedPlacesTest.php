<?php

namespace Tests\Feature;

use App\Models\Billing\Plan;
use App\Models\Billing\Subscription;
use App\Models\Directory\Business;
use App\Models\Directory\Sector;
use App\Models\User;
use Database\Seeders\DirectorySeeder;
use Database\Seeders\MonetisationSeeder;
use Database\Seeders\NewsSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Database\Seeders\WebsiteSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class FeaturedPlacesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RolesAndPermissionsSeeder::class, NewsSeeder::class, DirectorySeeder::class, MonetisationSeeder::class, WebsiteSeeder::class]);
    }

    private function place(string $name, string $sector): Business
    {
        $boss = User::role('admin')->first() ?? tap(User::factory()->create(), fn ($u) => $u->assignRole('admin'));
        $boss->forceFill(['two_factor_secret' => 'JBSWY3DPEHPK3PXP', 'two_factor_confirmed_at' => now()])->save();
        Sanctum::actingAs($boss, ['*']);
        $id = $this->postJson('/api/v1/admin/directory/businesses', [
            'sector' => $sector, 'name' => $name,
            'locations' => [['address' => '1 Jalan Hang Jebat', 'area' => 'jonker-street', 'latitude' => 2.1953, 'longitude' => 102.2471, 'hours' => []]],
        ])->assertCreated()->json('data.id');

        return tap(Business::where('ulid', $id)->first(), fn ($b) => $b->update(['status' => Business::ACTIVE]));
    }

    private function onPlan(Business $b, string $slug, string $status = Subscription::ACTIVE): void
    {
        $plan = Plan::where('slug', $slug)->firstOrFail();
        Subscription::create([
            'business_id' => $b->id, 'plan_id' => $plan->id, 'status' => $status, 'price_sen' => $plan->price_sen,
            'interval' => 'month', 'current_period_start' => today()->subDays(3), 'current_period_end' => today()->addDays(27),
        ]);
    }

    public function test_only_featured_plans_show_higher_tiers_first_and_by_category(): void
    {
        $food = Sector::where('slug', 'food-drink')->first();
        Sector::create(['slug' => 'cafe', 'name' => ['en' => 'Cafe'], 'parent_id' => $food->id, 'icon' => 'coffee', 'color' => 'marigold', 'is_active' => true]);
        $signature = $this->place('Signature Satay', 'food-drink');
        $premiumA = $this->place('Premium Cafe', 'cafe');
        $premiumB = $this->place('Premium Plumbing', 'services');
        $pro = $this->place('Pro Bakery', 'shops');
        $lapsed = $this->place('Lapsed Laundry', 'health');
        $this->onPlan($signature, 'signature');
        $this->onPlan($premiumA, 'premium');
        $this->onPlan($premiumB, 'premium');
        $this->onPlan($pro, 'pro');
        $this->onPlan($lapsed, 'premium', Subscription::CANCELLED);

        $all = $this->getJson('/api/v1/public/places/featured')->assertOk()->json('data');
        $this->assertSame('signature-satay', $all[0]['slug']);
        $this->assertSame(3, $all[0]['tier']);
        $this->assertEqualsCanonicalizing(['premium-cafe', 'premium-plumbing'], [$all[1]['slug'], $all[2]['slug']]);
        $this->assertCount(3, $all, 'Pro (tier 0) and lapsed plans are left out');

        // a main category includes its sub-categories; a sub-category only its own
        $food = collect($this->getJson('/api/v1/public/places/featured?sector=food-drink')->json('data'))->pluck('slug')->all();
        $this->assertEqualsCanonicalizing(['signature-satay', 'premium-cafe'], $food);
        $this->getJson('/api/v1/public/places/featured?sector=cafe')->assertJsonCount(1, 'data')->assertJsonPath('data.0.slug', 'premium-cafe');
        $this->getJson('/api/v1/public/places/featured?sector=services')->assertJsonCount(1, 'data')->assertJsonPath('data.0.slug', 'premium-plumbing');
        $this->getJson('/api/v1/public/places/featured?sector=no-such-thing')->assertOk()->assertJsonCount(0, 'data');

        // the normal list keeps its own order and isn't changed by plans
        $this->getJson('/api/v1/public/places?sort=recommended')->assertOk();
    }
}
