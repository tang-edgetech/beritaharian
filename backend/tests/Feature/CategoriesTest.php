<?php

namespace Tests\Feature;

use App\Models\Area;
use App\Models\Directory\Business;
use App\Models\Directory\Sector;
use App\Models\User;
use App\Services\SettingService;
use Database\Seeders\DirectorySeeder;
use Database\Seeders\NewsSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Database\Seeders\SubCategorySeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Categories with sub-categories, the yellow-pages search suggestions and the quick-pick buttons. */
class CategoriesTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RolesAndPermissionsSeeder::class, NewsSeeder::class, DirectorySeeder::class, SubCategorySeeder::class]);
        $this->admin = User::factory()->create();
        $this->admin->assignRole('admin');
        $this->admin->forceFill(['two_factor_exempt' => true])->save();
    }

    private function bakery(string $name = 'Roti Bakar Ujian'): array
    {
        Sanctum::actingAs($this->admin, ['*']);

        return $this->postJson('/api/v1/admin/directory/businesses', [
            'sector' => 'bakery',
            'name' => $name,
            // halal is a Food & drink detail: a Bakery fills it in too
            'details' => ['halal' => true],
            'locations' => [['address' => '1 Jalan Bunga Raya', 'latitude' => 2.2, 'longitude' => 102.25]],
        ])->assertCreated()->json('data');
    }

    public function test_sub_categories_are_seeded_in_three_languages_under_their_main_category(): void
    {
        $bakery = Sector::where('slug', 'bakery')->firstOrFail();

        $this->assertSame('food-drink', $bakery->parent->slug);
        $this->assertSame('Kedai roti & kek', $bakery->getTranslation('name', 'ms'));
        $this->assertSame('面包糕点店', $bakery->getTranslation('name', 'zh'));
        // seeding again changes nothing
        (new SubCategorySeeder)->run();
        $this->assertSame(1, Sector::where('slug', 'bakery')->count());
    }

    public function test_a_sub_category_place_uses_the_main_category_details_and_shows_under_both(): void
    {
        $place = $this->bakery();
        $this->assertEquals(['halal' => true], $place['details']);

        $this->getJson('/api/v1/public/places?sector=bakery')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/public/places?sector=food-drink')->assertOk()->assertJsonPath('data.0.slug', $place['slug']);
        $this->getJson('/api/v1/public/places?sector=plumber')->assertOk()->assertJsonCount(0, 'data');

        $sectors = collect($this->getJson('/api/v1/public/sectors')->assertOk()->json('data'))->keyBy('slug');
        $this->assertSame('food-drink', $sectors['bakery']['parent']);
        $this->assertGreaterThanOrEqual(1, $sectors['food-drink']['places_count']);
    }

    public function test_search_finds_a_place_by_its_category_name_in_another_language(): void
    {
        $place = $this->bakery('Kedai Pak Abu');

        // "面包" is in the Chinese name of Bakery, not in the place's own text
        $this->getJson('/api/v1/public/places?q='.urlencode('面包'))->assertOk()->assertJsonPath('data.0.slug', $place['slug']);
    }

    public function test_suggestions_list_matching_categories_in_any_language_and_places(): void
    {
        $this->bakery('Roti Canai Corner');

        $data = $this->getJson('/api/v1/public/places/suggest?q=roti')->assertOk()->json('data');
        $this->assertContains('bakery', array_column($data['categories'], 'slug'));
        $this->assertSame('food-drink', collect($data['categories'])->firstWhere('slug', 'bakery')['parent']['slug']);
        $this->assertSame('roti-canai-corner', $data['places'][0]['slug']);

        $this->assertContains('plumber', array_column($this->getJson('/api/v1/public/places/suggest?q=plum')->json('data.categories'), 'slug'));
        // too short: nothing
        $this->getJson('/api/v1/public/places/suggest?q=r')->assertJsonPath('data.categories', []);
    }

    public function test_museums_and_parks_are_sights_and_gyms_are_not(): void
    {
        $sectors = collect($this->getJson('/api/v1/public/sectors')->assertOk()->json('data'))->keyBy('slug');
        foreach (['things-to-do', 'museum', 'park'] as $slug) {
            $this->assertTrue($sectors[$slug]['is_sight'], $slug);
        }
        foreach (['gym-sports', 'food-drink', 'bakery', 'hotel'] as $slug) {
            $this->assertFalse($sectors[$slug]['is_sight'], $slug);
        }

        // a bakery is a business, so the sights list leaves it out; a museum is in it
        $this->bakery();
        $this->getJson('/api/v1/public/places?sights=1')->assertOk()->assertJsonCount(0, 'data');
        $museum = Business::where('slug', $this->bakery('Muzium Contoh')['slug'])->firstOrFail();
        $museum->update(['sector_id' => Sector::where('slug', 'museum')->value('id')]);
        $this->getJson('/api/v1/public/places?sights=1')->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.slug', 'muzium-contoh')->assertJsonPath('data.0.sector.is_sight', true);
        $this->getJson('/api/v1/public/places/pins?sights=1')->assertOk()->assertJsonCount(1, 'data');
    }

    public function test_the_directory_filters_businesses_open_now(): void
    {
        $this->travelTo('2026-12-28 10:00');
        $open = Business::where('slug', $this->bakery('Open Bakery')['slug'])->firstOrFail();
        $shut = Business::where('slug', $this->bakery('Shut Bakery')['slug'])->firstOrFail();
        foreach ([[$open, '09:00', '17:00'], [$shut, '18:00', '22:00']] as [$business, $from, $to]) {
            $business->locations()->firstOrFail()->hours()->create(['day' => 1, 'opens' => $from, 'closes' => $to]);
        }

        $this->getJson('/api/v1/public/businesses?open_now=1')->assertOk()
            ->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.slug', $open->slug);
        $this->getJson('/api/v1/public/businesses')->assertOk()->assertJsonPath('meta.total', 2);
    }

    public function test_a_chain_takes_one_row_when_a_list_asks_for_businesses(): void
    {
        $chain = Business::where('slug', $this->bakery('Chain Bakery')['slug'])->firstOrFail();
        $chain->locations()->create(['address' => '2 Jalan Klebang', 'latitude' => 2.21, 'longitude' => 102.2, 'area_id' => Area::where('slug', 'klebang')->value('id')]);
        $this->bakery('Single Bakery');

        $this->getJson('/api/v1/public/places?sector=bakery')->assertOk()->assertJsonPath('meta.total', 3);
        $rows = $this->getJson('/api/v1/public/places?sector=bakery&one_each=1')->assertOk()->assertJsonPath('meta.total', 2)->json('data');
        $this->assertSame(2, collect($rows)->firstWhere('slug', $chain->slug)['branch_count']);
        // the branch shown is the one that fits the filter
        $this->getJson('/api/v1/public/places?one_each=1&area=klebang')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.address', '2 Jalan Klebang');
        // near me: every branch
        $this->getJson('/api/v1/public/places?one_each=1&lat=2.2&lng=102.25')->assertOk()->assertJsonPath('meta.total', 3);
    }

    public function test_a_business_cannot_take_an_address_the_site_uses(): void
    {
        $this->assertSame('directory-2', $this->bakery('Directory')['slug']);
        $this->assertSame('category-2', $this->bakery('Category')['slug']);
    }

    public function test_quick_picks_come_from_settings_and_skip_hidden_categories(): void
    {
        $this->assertSame('restaurant', $this->getJson('/api/v1/public/sectors')->json('meta.quick_picks.0'));

        Sanctum::actingAs($this->admin, ['*']);
        $group = array_replace(app(SettingService::class)->group('directory'), ['quick_picks' => ['plumber', 'cafe', 'bakery']]);
        $this->putJson('/api/v1/admin/settings/directory', $group)->assertOk();
        $this->putJson('/api/v1/admin/settings/directory', array_replace($group, ['quick_picks' => ['no-such-thing']]))->assertStatus(422);

        Sector::where('slug', 'cafe')->update(['is_active' => false]);
        $this->getJson('/api/v1/public/sectors')->assertJsonPath('meta.quick_picks', ['plumber', 'bakery']);
    }

    public function test_only_one_level_of_sub_categories(): void
    {
        Sanctum::actingAs($this->admin, ['*']);
        $base = ['name' => 'Sourdough', 'color' => 'marigold'];

        // a sub-category can't hold sub-categories
        $this->postJson('/api/v1/admin/directory/sectors', $base + ['parent' => 'bakery'])->assertStatus(422)->assertJsonValidationErrors('parent');
        $this->postJson('/api/v1/admin/directory/sectors', $base + ['parent' => 'food-drink'])->assertCreated()->assertJsonPath('data.parent', 'food-drink');

        // a main category with sub-categories can't become one, or be deleted
        $this->putJson('/api/v1/admin/directory/sectors/services', ['name' => 'Services', 'slug' => 'services', 'color' => 'pandan', 'parent' => 'shops'])
            ->assertStatus(422)->assertJsonValidationErrors('parent');
        $this->deleteJson('/api/v1/admin/directory/sectors/services')->assertStatus(422);
    }
}
