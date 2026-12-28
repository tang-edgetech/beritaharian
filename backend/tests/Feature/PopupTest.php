<?php

namespace Tests\Feature;

use App\Models\Site\Popup;
use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PopupTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesAndPermissionsSeeder::class);
        $this->admin = User::factory()->create();
        $this->admin->assignRole('admin');
        $this->admin->forceFill(['two_factor_secret' => 'JBSWY3DPEHPK3PXP', 'two_factor_confirmed_at' => now()])->save();
        Storage::fake('media');
    }

    private function add(array $fields, bool $image = true): TestResponse
    {
        Sanctum::actingAs($this->admin, ['*']);

        return $this->post('/api/v1/admin/popups', $fields + ($image ? ['image' => UploadedFile::fake()->image('ad.jpg', 800, 800)] : []), ['Accept' => 'application/json']);
    }

    public function test_popups_keep_their_look_rules_and_only_live_ones_reach_the_site(): void
    {
        $this->add([
            'name' => 'Durian fest top ad',
            'title' => 'Durian season is here',
            'body' => 'Free tasting this weekend at Jonker Street.',
            'action_type' => 'new_tab',
            'action_value' => 'https://example.com/durian',
            'priority' => 5,
            'is_sponsored' => '1',
            'settings' => [
                'layout' => 'image_left', 'transition' => 'popout', 'duration' => 500, 'position' => 'bottom_right',
                'background' => '#FFF4E0', 'overlay' => 40, 'overlay_blur' => '1',
                'trigger' => 'scroll', 'scroll_percent' => 50, 'pages' => 'choose', 'sections' => ['home', 'news'],
                'exclude_paths' => ['/account', '/news/local/*'], 'devices' => 'mobile', 'audience' => 'signed_out', 'languages' => ['ms'],
                'frequency' => 'period', 'storage' => 'cookie', 'period_value' => 12, 'period_unit' => 'hours', 'max_shows' => 3, 'auto_close' => 15,
            ],
        ])->assertCreated()->assertJsonPath('data.settings.transition', 'popout');
        $this->add(['name' => 'Words only', 'title' => 'Polling day roads', 'action_type' => 'link', 'action_value' => '/alerts', 'settings' => ['layout' => 'text', 'frequency' => 'always']], false)->assertCreated();
        $this->add(['name' => 'Later', 'action_type' => 'none', 'settings' => ['layout' => 'image'], 'starts_at' => now()->addDay()->toIso8601String()])->assertCreated();
        $this->add(['name' => 'Off', 'action_type' => 'none', 'is_active' => '0', 'settings' => ['layout' => 'image']])->assertCreated();

        $live = $this->getJson('/api/v1/public/popups')->assertOk()->json('data');
        $this->assertCount(2, $live);
        // highest priority first
        $this->assertSame('Durian season is here', $live[0]['title']);
        $s = $live[0]['settings'];
        $this->assertSame(['image_left', 'popout', 500, 'bottom_right', '#FFF4E0', true], [$s['layout'], $s['transition'], $s['duration'], $s['position'], $s['background'], $s['overlay_blur']]);
        $this->assertSame(['scroll', 50, ['home', 'news'], ['/account', '/news/local/*'], 'mobile', 'signed_out', ['ms']], [$s['trigger'], $s['scroll_percent'], $s['sections'], $s['exclude_paths'], $s['devices'], $s['audience'], $s['languages']]);
        $this->assertSame(['period', 'cookie', 12, 'hours', 3, 15], [$s['frequency'], $s['storage'], $s['period_value'], $s['period_unit'], $s['max_shows'], $s['auto_close']]);
        // every setting is always there, defaults filled in
        $this->assertSame(array_keys(Popup::DEFAULTS), array_keys($live[1]['settings']));
        $this->assertNull($live[1]['image']);

        // views, taps and closes are counted
        $id = $live[0]['id'];
        foreach (['view', 'view', 'click', 'close'] as $event) {
            $this->postJson("/api/v1/public/popups/{$id}/{$event}")->assertNoContent();
        }
        $this->postJson("/api/v1/public/popups/{$id}/hack")->assertNotFound();
        $this->assertSame([2, 1, 1], array_values(Popup::where('ulid', $id)->first(['views', 'clicks', 'closes'])->only(['views', 'clicks', 'closes'])));

        // bulk: switch off, count from zero
        $this->postJson('/api/v1/admin/popups/bulk', ['action' => 'reset', 'ids' => [$id]])->assertOk()->assertJsonPath('message', '1 popup counted from zero again.');
        $this->postJson('/api/v1/admin/popups/bulk', ['action' => 'off', 'ids' => [$id]])->assertOk();
        $this->assertCount(1, $this->getJson('/api/v1/public/popups')->json('data'));
        $this->assertSame(0, Popup::where('ulid', $id)->value('views'));
    }

    public function test_copy_starts_switched_off_and_editing_keeps_unsent_settings(): void
    {
        $id = $this->add(['name' => 'Raya sale', 'title' => 'Raya sale', 'action_type' => 'link', 'action_value' => '/business', 'settings' => ['transition' => 'bounce', 'trigger' => 'exit']])->json('data.id');

        // a save that only changes the look keeps the trigger
        $this->post("/api/v1/admin/popups/{$id}", ['name' => 'Raya sale', 'title' => 'Raya sale', 'action_type' => 'link', 'action_value' => '/business', 'settings' => ['transition' => 'flip']], ['Accept' => 'application/json'])
            ->assertOk()->assertJsonPath('data.settings.transition', 'flip')->assertJsonPath('data.settings.trigger', 'exit');

        $copy = $this->postJson("/api/v1/admin/popups/{$id}/copy")->assertCreated()->json('data');
        $this->assertSame('Copy of Raya sale', $copy['name']);
        $this->assertFalse($copy['is_active']);
        $this->assertNotNull($copy['image']);
        $this->assertSame('flip', $copy['settings']['transition']);
    }

    public function test_bad_popups_get_friendly_messages_and_readers_cant_manage_them(): void
    {
        $this->add(['name' => 'x', 'action_type' => 'none', 'settings' => ['layout' => 'image']], false)->assertStatus(422)->assertJsonPath('message', 'A picture-only popup needs a picture.');
        $this->add(['name' => 'x', 'action_type' => 'none', 'settings' => ['layout' => 'text']], false)->assertStatus(422)->assertJsonPath('message', 'Add a title or a message, or choose the “Picture Only” layout.');
        $this->add(['name' => 'x', 'action_type' => 'none', 'settings' => ['transition' => 'explode', 'background' => 'red', 'include_paths' => ['news']]])
            ->assertStatus(422)->assertJsonValidationErrors(['settings.transition', 'settings.background', 'settings.include_paths.0']);
        $this->add(['name' => 'x', 'action_type' => 'new_tab', 'action_value' => 'javascript:alert(1)'])->assertStatus(422)->assertJsonValidationErrors('action_value');
        $this->add(['name' => 'x', 'action_type' => 'none', 'image' => UploadedFile::fake()->image('tiny.jpg', 200, 100)], false)->assertStatus(422)->assertJsonValidationErrors('image');

        $reader = User::factory()->create();
        Sanctum::actingAs($reader, ['*']);
        $this->getJson('/api/v1/admin/popups')->assertForbidden();
    }
}
