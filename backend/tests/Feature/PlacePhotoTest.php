<?php

namespace Tests\Feature;

use App\Models\Directory\Business;
use App\Models\Directory\PhotoSubmission;
use App\Models\User;
use Database\Seeders\DirectorySeeder;
use Database\Seeders\NewsSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PlacePhotoTest extends TestCase
{
    use RefreshDatabase;

    private User $moderator;

    private User $reader;

    private Business $place;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RolesAndPermissionsSeeder::class, NewsSeeder::class, DirectorySeeder::class]);
        $this->moderator = User::factory()->create(['name' => 'Mod Erator']);
        $this->moderator->assignRole('moderator');
        $this->reader = User::factory()->create(['name' => 'Aisyah Binti Ali']);
        Storage::fake('local');
        Storage::fake('media');
        Sanctum::actingAs($this->moderator, ['*']);
        $slug = $this->postJson('/api/v1/admin/directory/businesses', [
            'sector' => 'food-drink', 'name' => 'Kopitiam Gambar',
            'locations' => [['address' => '1 Jalan Hang Jebat', 'area' => 'jonker-street', 'latitude' => 2.1953, 'longitude' => 102.2471]],
        ])->assertCreated()->json('data.slug');
        $this->place = Business::where('slug', $slug)->firstOrFail();
    }

    /** A sharp, evenly lit test picture: a checkerboard with a seed-shifted pattern so each one hashes differently. */
    private function photo(int $w = 1200, int $h = 900, int $seed = 1, ?int $flat = null): UploadedFile
    {
        $img = imagecreatetruecolor($w, $h);
        if ($flat !== null) {
            imagefill($img, 0, 0, imagecolorallocate($img, $flat, $flat, $flat));
        } else {
            mt_srand($seed);
            $cell = 20 + $seed * 7;
            for ($y = 0; $y < $h; $y += $cell) {
                for ($x = 0; $x < $w; $x += $cell) {
                    $v = mt_rand(40, 215);
                    imagefilledrectangle($img, $x, $y, $x + $cell - 1, $y + $cell - 1, imagecolorallocate($img, $v, (int) ($v * 0.8), 255 - $v));
                }
            }
        }
        $path = tempnam(sys_get_temp_dir(), 'pp').'.jpg';
        imagejpeg($img, $path, 92);
        imagedestroy($img);

        return new UploadedFile($path, "photo-{$seed}.jpg", 'image/jpeg', null, true);
    }

    private function send(UploadedFile $file, string $caption = 'Front of the shop')
    {
        Sanctum::actingAs($this->reader, ['*']);

        return $this->post("/api/v1/me/places/{$this->place->slug}/photos", ['photo' => $file, 'caption' => $caption], ['Accept' => 'application/json']);
    }

    public function test_readers_send_photos_that_only_show_after_approval(): void
    {
        $this->send($this->photo())->assertCreated()->assertJsonPath('data.status', 'pending');

        // not on the place page yet
        $this->getJson("/api/v1/public/places/{$this->place->slug}")->assertOk()->assertJsonCount(0, 'data.community_photos');
        $this->getJson("/api/v1/me/places/{$this->place->slug}/photos")->assertOk()->assertJsonCount(1, 'data');

        // staff see it with its checks
        Sanctum::actingAs($this->moderator, ['*']);
        $row = $this->getJson('/api/v1/admin/directory/photos?filter[status]=pending')->assertOk()
            ->assertJsonPath('meta.waiting', 1)->json('data.0');
        $this->assertSame(1200, $row['checks']['width']);
        $this->assertSame('Aisyah Binti Ali', $row['sender']['name']);

        $this->postJson("/api/v1/admin/directory/photos/{$row['id']}/decide", ['action' => 'approve'])->assertOk()
            ->assertJsonPath('data.status', 'approved');

        $shown = $this->getJson("/api/v1/public/places/{$this->place->slug}")->assertOk()->json('data.community_photos');
        $this->assertCount(1, $shown);
        $this->assertSame('Aisyah', $shown[0]['credit']); // first name only
        $this->assertSame('Front of the shop', $shown[0]['caption']);

        // can't be decided twice
        $this->postJson("/api/v1/admin/directory/photos/{$row['id']}/decide", ['action' => 'reject', 'reason' => 'x'])->assertStatus(422);

        // taking it down again removes it from the page
        $this->postJson("/api/v1/admin/directory/photos/{$row['id']}/decide", ['action' => 'withdraw'])->assertStatus(422)
            ->assertJsonValidationErrors('reason');
        $this->postJson("/api/v1/admin/directory/photos/{$row['id']}/decide", ['action' => 'withdraw', 'reason' => 'Shows a person’s face'])->assertOk();
        $this->getJson("/api/v1/public/places/{$this->place->slug}")->assertJsonCount(0, 'data.community_photos');
    }

    public function test_poor_photos_are_refused_with_a_friendly_reason(): void
    {
        $this->send($this->photo(500, 400))->assertStatus(422)->assertJsonPath('code', 'PHOTO_TOO_SMALL');
        $this->send($this->photo(3000, 700))->assertStatus(422)->assertJsonPath('code', 'PHOTO_BAD_SHAPE');
        $this->send($this->photo(flat: 5))->assertStatus(422)->assertJsonPath('code', 'PHOTO_TOO_DARK');
        $this->send($this->photo(flat: 128))->assertStatus(422)->assertJsonPath('code', 'PHOTO_BLURRY');

        $not = UploadedFile::fake()->create('menu.pdf', 100, 'application/pdf');
        $this->send($not)->assertStatus(422)->assertJsonValidationErrors('photo');
        $huge = UploadedFile::fake()->create('big.jpg', 11000, 'image/jpeg');
        $this->send($huge)->assertStatus(422)->assertJsonValidationErrors('photo');

        // the same picture twice is caught
        $this->send($this->photo(seed: 3))->assertCreated();
        $this->send($this->photo(seed: 3))->assertStatus(422)->assertJsonPath('code', 'PHOTO_DUPLICATE');

        $this->assertSame(1, PhotoSubmission::count());
    }

    public function test_turned_down_photos_are_deleted_and_staff_need_the_permission(): void
    {
        $this->send($this->photo(seed: 1))->assertCreated();
        $this->send($this->photo(seed: 2))->assertCreated();
        $ids = PhotoSubmission::pluck('ulid')->all();

        Sanctum::actingAs($this->reader, ['*']);
        $this->getJson('/api/v1/admin/directory/photos')->assertForbidden();

        Sanctum::actingAs($this->moderator, ['*']);
        $this->postJson('/api/v1/admin/directory/photos/bulk', ['action' => 'reject', 'ids' => $ids])->assertStatus(422);
        $this->postJson('/api/v1/admin/directory/photos/bulk', ['action' => 'reject', 'ids' => $ids, 'reason' => 'Not this place'])
            ->assertOk()->assertJsonPath('message', '2 photos turned down.');

        $this->assertSame(0, PhotoSubmission::whereNotNull('media_id')->count());
        Sanctum::actingAs($this->reader, ['*']);
        $mine = $this->getJson("/api/v1/me/places/{$this->place->slug}/photos")->json('data');
        $this->assertSame('Not this place', $mine[0]['reason']);
        $this->assertNull($mine[0]['thumb']);
    }
}
