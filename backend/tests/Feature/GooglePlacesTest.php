<?php

namespace Tests\Feature;

use App\Models\Directory\Business;
use App\Models\User;
use Database\Seeders\DirectorySeeder;
use Database\Seeders\NewsSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class GooglePlacesTest extends TestCase
{
    use RefreshDatabase;

    private const PLACE_ID = 'ChIJ_test_place_1234';

    private User $moderator;

    private string $slug;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RolesAndPermissionsSeeder::class, NewsSeeder::class, DirectorySeeder::class]);
        $this->moderator = User::factory()->create();
        $this->moderator->assignRole('moderator');
        Sanctum::actingAs($this->moderator, ['*']);
        $this->slug = $this->postJson('/api/v1/admin/directory/businesses', [
            'sector' => 'food-drink', 'name' => 'Kopitiam Google',
            'locations' => [['address' => '1 Jalan Hang Jebat', 'area' => 'jonker-street', 'latitude' => 2.1953, 'longitude' => 102.2471]],
        ])->assertCreated()->json('data.slug');
    }

    private function fakeGoogle(): void
    {
        Http::fake([
            'places.googleapis.com/v1/places:searchText' => Http::response(['places' => [[
                'id' => self::PLACE_ID, 'displayName' => ['text' => 'Kopitiam Google'], 'formattedAddress' => '1 Jalan Hang Jebat, Melaka',
                'rating' => 4.4, 'userRatingCount' => 812, 'googleMapsUri' => 'https://maps.google.com/?cid=1',
            ]]]),
            'places.googleapis.com/v1/places/'.self::PLACE_ID.'/photos/*' => Http::response(['photoUri' => 'https://lh3.googleusercontent.com/p/abc']),
            'places.googleapis.com/v1/places/'.self::PLACE_ID => Http::response([
                'rating' => 4.43, 'userRatingCount' => 812, 'googleMapsUri' => 'https://maps.google.com/?cid=1',
                'photos' => [['name' => 'places/'.self::PLACE_ID.'/photos/p1', 'widthPx' => 1600, 'heightPx' => 1200, 'authorAttributions' => [['displayName' => 'Ah Kow', 'uri' => 'https://maps.google.com/contrib/1']]]],
            ]),
        ]);
    }

    public function test_it_stays_off_without_a_key(): void
    {
        config(['services.google_places.key' => null]);
        Http::fake();

        $this->getJson('/api/v1/admin/directory/google/search?q=kopitiam')->assertStatus(422)->assertJsonPath('code', 'GOOGLE_OFF');
        Business::where('slug', $this->slug)->update(['google_place_id' => self::PLACE_ID]);
        $this->getJson("/api/v1/public/places/{$this->slug}/google")->assertOk()->assertJsonPath('data', null);
        Http::assertNothingSent();
    }

    public function test_staff_link_a_place_and_readers_see_googles_rating_and_credited_photos(): void
    {
        config(['services.google_places.key' => 'test-key']);
        $this->fakeGoogle();

        $found = $this->getJson('/api/v1/admin/directory/google/search?q=kopitiam google melaka')->assertOk()->json('data.0');
        $this->assertSame(self::PLACE_ID, $found['place_id']);

        $id = Business::where('slug', $this->slug)->value('ulid');
        $this->putJson("/api/v1/admin/directory/businesses/{$id}/google", ['place_id' => 'not a real id!'])->assertStatus(422);
        $this->putJson("/api/v1/admin/directory/businesses/{$id}/google", ['place_id' => self::PLACE_ID])->assertOk()
            ->assertJsonPath('data.place_id', self::PLACE_ID);

        $google = $this->getJson("/api/v1/public/places/{$this->slug}/google")->assertOk()->json('data');
        $this->assertSame(4.4, $google['rating']);
        $this->assertSame(812, $google['rating_count']);
        $this->assertSame('https://lh3.googleusercontent.com/p/abc', $google['photos'][0]['url']);
        $this->assertSame('Ah Kow', $google['photos'][0]['authors'][0]['name']);

        // the key never leaves the server
        $this->assertStringNotContainsString('test-key', json_encode($google));

        // cached: a second visit doesn't call Google again
        $calls = count(Http::recorded());
        $this->getJson("/api/v1/public/places/{$this->slug}/google")->assertOk();
        $this->assertCount($calls, Http::recorded());

        $this->putJson("/api/v1/admin/directory/businesses/{$id}/google", ['place_id' => null])->assertOk();
        $this->getJson("/api/v1/public/places/{$this->slug}/google")->assertJsonPath('data', null);
    }
}
