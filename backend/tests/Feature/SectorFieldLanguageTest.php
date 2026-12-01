<?php

namespace Tests\Feature;

use App\Models\Directory\Sector;
use App\Models\User;
use App\Services\Directory\DetailSchema;
use Database\Seeders\ChineseNamesSeeder;
use Database\Seeders\DirectorySeeder;
use Database\Seeders\MalayNamesSeeder;
use Database\Seeders\NewsSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** A sector's detail fields (labels, units, choices) in Bahasa Melayu and Chinese; choice values stay English. */
class SectorFieldLanguageTest extends TestCase
{
    use RefreshDatabase;

    private User $moderator;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RolesAndPermissionsSeeder::class, NewsSeeder::class, DirectorySeeder::class, MalayNamesSeeder::class, ChineseNamesSeeder::class]);
        $this->moderator = User::factory()->create();
        $this->moderator->assignRole('moderator');
    }

    private function place(string $name, array $details): string
    {
        Sanctum::actingAs($this->moderator, ['*']);

        return $this->postJson('/api/v1/admin/directory/businesses', [
            'sector' => 'food-drink',
            'name' => $name,
            'details' => $details,
            'locations' => [['address' => '1 Jalan Hang Jebat', 'latitude' => 2.1953, 'longitude' => 102.2471]],
        ])->assertCreated()->json('data.slug');
    }

    private function field(array $sectors, string $sector, string $key): array
    {
        $fields = collect($sectors)->firstWhere('slug', $sector)['fields'];

        return collect($fields)->firstWhere('key', $key);
    }

    public function test_public_sector_fields_come_in_the_readers_language_with_english_option_values(): void
    {
        $en = $this->getJson('/api/v1/public/sectors')->assertOk()->json('data');
        $cuisine = $this->field($en, 'food-drink', 'cuisine');
        $this->assertSame('Cuisine', $cuisine['label']);
        $this->assertSame('Malay', $cuisine['option_labels']['Malay']);
        $this->assertArrayNotHasKey('translations', $cuisine);

        $ms = $this->getJson('/api/v1/public/sectors', ['X-Locale' => 'ms'])->json('data');
        $cuisine = $this->field($ms, 'food-drink', 'cuisine');
        $this->assertSame('Masakan', $cuisine['label']);
        $this->assertContains('Malay', $cuisine['options']);
        $this->assertSame('Melayu', $cuisine['option_labels']['Malay']);
        $this->assertSame('Nyonya', $cuisine['option_labels']['Nyonya']); // no translation: English
        $this->assertSame('bintang', $this->field($ms, 'stays', 'star_rating')['unit']);
        $this->assertArrayNotHasKey('translations', $cuisine);

        $zh = $this->getJson('/api/v1/public/sectors', ['X-Locale' => 'zh'])->json('data');
        $cuisine = $this->field($zh, 'food-drink', 'cuisine');
        $this->assertSame('菜系', $cuisine['label']);
        $this->assertSame('娘惹', $cuisine['option_labels']['Nyonya']);
        $this->assertSame('清真', $this->field($zh, 'food-drink', 'halal')['label']);
        $this->assertSame('RM RM', $this->field($zh, 'food-drink', 'price_range')['option_labels']['RM RM']);
    }

    public function test_place_details_are_translated_and_the_option_filter_still_works(): void
    {
        $slug = $this->place('Rumah Nyonya Ujian', ['halal' => false, 'cuisine' => ['Malay', 'Nyonya'], 'price_range' => 'RM RM', 'seats' => 40]);
        $this->place('Kedai Lain', ['cuisine' => ['Indian']]);

        $en = collect($this->getJson("/api/v1/public/places/{$slug}")->json('data.details'))->keyBy('key');
        $this->assertSame(['Cuisine', 'Malay, Nyonya'], [$en['cuisine']['label'], $en['cuisine']['display']]);

        $ms = collect($this->getJson("/api/v1/public/places/{$slug}", ['X-Locale' => 'ms'])->json('data.details'))->keyBy('key');
        $this->assertSame(['Masakan', 'Melayu, Nyonya'], [$ms['cuisine']['label'], $ms['cuisine']['display']]);
        $this->assertSame(['Malay', 'Nyonya'], $ms['cuisine']['value']);
        $this->assertSame(['Julat harga', 'RM RM'], [$ms['price_range']['label'], $ms['price_range']['display']]);
        $this->assertSame('Tempat duduk', $ms['seats']['label']);

        $zh = collect($this->getJson("/api/v1/public/places/{$slug}", ['X-Locale' => 'zh'])->json('data.details'))->keyBy('key');
        $this->assertSame(['菜系', '马来、娘惹'], [$zh['cuisine']['label'], $zh['cuisine']['display']]);
        $this->assertSame(['清真', '否'], [$zh['halal']['label'], $zh['halal']['display']]);

        foreach ([[], ['X-Locale' => 'ms'], ['X-Locale' => 'zh']] as $headers) {
            $found = $this->getJson('/api/v1/public/places?sector=food-drink&details[cuisine]=Nyonya', $headers)->json('data');
            $this->assertSame(['Rumah Nyonya Ujian'], array_column($found, 'name'));
        }
    }

    public function test_admin_saves_field_translations_and_drops_unknown_choices(): void
    {
        Sanctum::actingAs($this->moderator, ['*']);
        $sector = $this->getJson('/api/v1/admin/directory/sectors/food-drink')->assertOk()->json('data');
        $cuisine = collect($sector['fields'])->firstWhere('key', 'cuisine');
        $this->assertSame('Cuisine', $cuisine['label']); // the admin edits the English
        $this->assertSame('Melayu', $cuisine['translations']['ms']['options']['Malay']);

        $fields = array_map(function (array $f) {
            if ($f['key'] === 'cuisine') {
                $f['translations']['ms'] = ['label' => '  Jenis masakan  ', 'unit' => 'ignored', 'options' => ['Malay' => 'Masakan Melayu', 'Klingon' => 'x', 'Nyonya' => '']];
                $f['translations']['fr'] = ['label' => 'Cuisine'];
            }
            if ($f['key'] === 'seats') {
                $f['translations']['zh'] = ['label' => str_repeat('座', 80), 'unit' => '个'];
            }

            return $f;
        }, $sector['fields']);

        $saved = $this->putJson('/api/v1/admin/directory/sectors/food-drink', [
            'name' => $sector['name'], 'color' => $sector['color'], 'icon' => $sector['icon'], 'fields' => $fields,
        ])->assertOk()->json('data.fields');

        $cuisine = collect($saved)->firstWhere('key', 'cuisine');
        $this->assertSame('Cuisine', $cuisine['label']);
        $this->assertSame(['label' => 'Jenis masakan', 'options' => ['Malay' => 'Masakan Melayu']], $cuisine['translations']['ms']);
        $this->assertArrayNotHasKey('fr', $cuisine['translations']);
        $this->assertSame('马来', $cuisine['translations']['zh']['options']['Malay']); // kept
        $seats = collect($saved)->firstWhere('key', 'seats');
        $this->assertSame(60, mb_strlen($seats['translations']['zh']['label']));
        $this->assertSame('个', $seats['translations']['zh']['unit']);

        $ms = $this->getJson('/api/v1/public/sectors', ['X-Locale' => 'ms'])->json('data');
        $this->assertSame('Masakan Melayu', $this->field($ms, 'food-drink', 'cuisine')['option_labels']['Malay']);
    }

    public function test_seeders_keep_field_translations_staff_wrote_and_the_english(): void
    {
        $sector = Sector::where('slug', 'food-drink')->first();
        $fields = array_map(function (array $f) {
            if ($f['key'] === 'cuisine') {
                $f['translations']['ms']['label'] = 'Juadah';
                unset($f['translations']['ms']['options']['Malay']);
            }

            return $f;
        }, $sector->fields());
        $sector->update(['attribute_schema' => DetailSchema::cleanFields($fields)]);

        $this->seed(MalayNamesSeeder::class);

        $cuisine = collect($sector->refresh()->fields())->firstWhere('key', 'cuisine');
        $this->assertSame('Juadah', $cuisine['translations']['ms']['label']);
        $this->assertSame('Melayu', $cuisine['translations']['ms']['options']['Malay']); // empty again, so filled
        $this->assertSame('Cuisine', $cuisine['label']);
        $this->assertSame('Malay', $cuisine['options'][0]);
    }
}
