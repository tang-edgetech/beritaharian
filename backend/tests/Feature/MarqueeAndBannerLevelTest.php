<?php

namespace Tests\Feature;

use App\Models\Site\MarqueeItem;
use App\Models\User;
use Database\Seeders\NewsSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MarqueeAndBannerLevelTest extends TestCase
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

    public function test_marquee_runs_urgent_lines_first_and_hides_ended_ones(): void
    {
        Sanctum::actingAs($this->admin, ['*']);
        $this->postJson('/api/v1/admin/marquee', ['kind' => 'hot_deal', 'text' => 'Cendol RM2 today only', 'action_type' => 'whatsapp', 'action_value' => '012-345 6789', 'action_message' => 'Cendol deal'])
            ->assertCreated();
        $this->postJson('/api/v1/admin/marquee', ['kind' => 'urgent', 'text' => 'Jalan Hang Tuah closed until 6pm', 'action_type' => 'link', 'action_value' => '/alerts', 'translations' => ['ms' => ['text' => 'Jalan Hang Tuah ditutup hingga 6 petang']]])
            ->assertCreated();
        $this->postJson('/api/v1/admin/marquee', ['kind' => 'limited_offer', 'text' => 'Old offer', 'action_type' => 'none', 'starts_at' => now()->subDays(3)->toIso8601String(), 'ends_at' => now()->subDay()->toIso8601String()])
            ->assertCreated();

        // bad links are refused with a friendly message
        $this->postJson('/api/v1/admin/marquee', ['kind' => 'notice', 'text' => 'x', 'action_type' => 'link', 'action_value' => 'javascript:alert(1)'])
            ->assertUnprocessable()->assertJsonValidationErrors('action_value');

        $live = $this->getJson('/api/v1/public/marquee')->assertOk()->json('data');
        $this->assertCount(2, $live);
        $this->assertSame('urgent', $live[0]['kind']);
        $this->assertSame('https://wa.me/60123456789?text=Cendol%20deal', $live[1]['href']);

        $this->getJson('/api/v1/public/marquee', ['Accept-Language' => 'ms'])->assertOk();

        $this->postJson("/api/v1/public/marquee/{$live[1]['id']}/click")->assertNoContent();
        $this->assertSame(1, MarqueeItem::where('ulid', $live[1]['id'])->value('clicks'));

        $this->postJson('/api/v1/admin/marquee/bulk', ['action' => 'off', 'ids' => [$live[0]['id']]])->assertOk()->assertJsonPath('message', '1 marquee line switched off.');
        $this->assertCount(1, $this->getJson('/api/v1/public/marquee')->json('data'));
    }

    public function test_marquee_needs_the_banner_permission(): void
    {
        $reader = User::factory()->create();
        $reader->assignRole('member');
        Sanctum::actingAs($reader, ['*']);
        $this->getJson('/api/v1/admin/marquee')->assertForbidden();
    }

    public function test_promotions_pinned_to_a_section_show_only_there_for_their_dates_and_count_views(): void
    {
        $this->seed(NewsSeeder::class);
        Sanctum::actingAs($this->admin, ['*']);
        $add = fn (array $f) => $this->post('/api/v1/admin/banners', $f + ['action_type' => 'new_tab', 'action_value' => 'https://example.com/fair', 'image' => UploadedFile::fake()->image('e.jpg', 1200, 675)], ['Accept' => 'application/json']);

        $add(['title' => 'Durian fair this weekend', 'section' => 'events', 'ends_at' => now()->addDays(3)->toIso8601String()])->assertCreated();
        $add(['title' => 'Next month', 'section' => 'events', 'starts_at' => now()->addMonth()->toIso8601String()])->assertCreated();
        $add(['title' => 'Nowhere', 'section' => 'no-such-section'])->assertUnprocessable()->assertJsonValidationErrors('section');

        $this->getJson('/api/v1/public/banners')->assertOk()->assertJsonCount(0, 'data');
        $pinned = $this->getJson('/api/v1/public/banners?section=events')->assertOk()->assertJsonCount(1, 'data')->json('data.0');
        $this->assertSame('events', $pinned['section']);
        $this->assertNotNull($pinned['ends_at']);

        $this->postJson('/api/v1/public/banners/views', ['ids' => [$pinned['id'], $pinned['id']]])->assertNoContent();
        $this->getJson('/api/v1/admin/banners?filter[placement]=events&sort=-views')->assertOk()
            ->assertJsonCount(2, 'data')->assertJsonPath('data.0.views', 1);
    }

    public function test_banner_levels_set_order_and_picture_size(): void
    {
        Sanctum::actingAs($this->admin, ['*']);
        $add = fn (array $f, array $size) => $this->post('/api/v1/admin/banners', $f + ['action_type' => 'none', 'image' => UploadedFile::fake()->image('b.jpg', ...$size)], ['Accept' => 'application/json']);

        $add(['title' => 'Basic tile', 'level' => 'basic'], [800, 600])->assertCreated();
        $add(['title' => 'Standard card', 'level' => 'standard'], [1200, 675])->assertCreated();
        $add(['title' => 'Premium hero', 'level' => 'premium'], [1920, 640])->assertCreated();
        // a premium banner needs a wide picture
        $add(['title' => 'Too small', 'level' => 'premium'], [800, 600])->assertUnprocessable()->assertJsonValidationErrors('image');

        $live = $this->getJson('/api/v1/public/banners')->assertOk()->json('data');
        $this->assertSame(['premium', 'standard', 'basic'], array_column($live, 'level'));

        $this->getJson('/api/v1/admin/banners?filter[level]=standard')->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.levels.standard.live', 1);
    }
}
