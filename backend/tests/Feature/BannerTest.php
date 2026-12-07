<?php

namespace Tests\Feature;

use App\Models\Site\Banner;
use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BannerTest extends TestCase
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

    private function add(array $fields): \Illuminate\Testing\TestResponse
    {
        Sanctum::actingAs($this->admin, ['*']);

        return $this->post('/api/v1/admin/banners', $fields + ['image' => UploadedFile::fake()->image('banner.jpg', 1920, 800)], ['Accept' => 'application/json']);
    }

    public function test_banners_open_a_site_whatsapp_or_email_and_only_live_ones_show(): void
    {
        $this->add(['title' => 'Visit our sponsor', 'action_type' => 'new_tab', 'action_value' => 'https://example.com/promo', 'is_sponsored' => '1'])->assertCreated();
        $this->add(['title' => 'Ask us on WhatsApp', 'action_type' => 'whatsapp', 'action_value' => '012-345 6789', 'action_message' => 'Hi, I saw your banner'])->assertCreated();
        $this->add(['title' => 'Email the desk', 'action_type' => 'email', 'action_value' => 'desk@example.com', 'action_message' => 'Story tip'])->assertCreated();
        $this->add(['title' => 'Read the guide', 'action_type' => 'link', 'action_value' => '/places'])->assertCreated();
        $this->add(['title' => 'Next week', 'action_type' => 'none', 'starts_at' => now()->addWeek()->toIso8601String()])->assertCreated();

        $live = $this->getJson('/api/v1/public/banners')->assertOk()->json('data');
        $this->assertCount(4, $live);
        $by = collect($live)->keyBy('title');
        $this->assertSame('https://example.com/promo', $by['Visit our sponsor']['href']);
        $this->assertTrue($by['Visit our sponsor']['is_sponsored']);
        $this->assertSame('https://wa.me/60123456789?text=Hi%2C%20I%20saw%20your%20banner', $by['Ask us on WhatsApp']['href']);
        $this->assertSame('mailto:desk@example.com?subject=Story%20tip', $by['Email the desk']['href']);
        $this->assertSame('/places', $by['Read the guide']['href']);

        // clicks are counted
        $this->postJson("/api/v1/public/banners/{$by['Read the guide']['id']}/click")->assertNoContent();
        $this->assertSame(1, Banner::where('ulid', $by['Read the guide']['id'])->value('clicks'));

        // switching off hides it; reordering changes the slider order
        $this->postJson('/api/v1/admin/banners/bulk', ['action' => 'off', 'ids' => [$by['Email the desk']['id']]])->assertOk()->assertJsonPath('message', '1 banner switched off.');
        $order = [$by['Read the guide']['id'], $by['Visit our sponsor']['id'], $by['Ask us on WhatsApp']['id']];
        $this->putJson('/api/v1/admin/banners/order', ['ids' => $order])->assertOk();
        $this->assertSame($order, collect($this->getJson('/api/v1/public/banners')->json('data'))->pluck('id')->all());
    }

    public function test_bad_banners_get_friendly_messages_and_readers_cant_edit(): void
    {
        $this->add(['title' => 'x', 'action_type' => 'whatsapp', 'action_value' => 'call me'])->assertStatus(422)->assertJsonValidationErrors('action_value');
        $this->add(['title' => 'x', 'action_type' => 'new_tab', 'action_value' => 'javascript:alert(1)'])->assertStatus(422)->assertJsonValidationErrors('action_value');
        $this->add(['title' => 'x', 'action_type' => 'link', 'action_value' => 'javascript:alert(1)'])->assertStatus(422)->assertJsonValidationErrors('action_value');
        $this->post('/api/v1/admin/banners', ['title' => 'x', 'action_type' => 'none', 'image' => UploadedFile::fake()->image('small.jpg', 600, 200)], ['Accept' => 'application/json'])
            ->assertStatus(422)->assertJsonValidationErrors('image');

        Sanctum::actingAs(User::factory()->create(), ['*']);
        $this->getJson('/api/v1/admin/banners')->assertForbidden();
    }
}
