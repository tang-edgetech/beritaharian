<?php

namespace Tests\Feature;

use App\Models\LoginHistory;
use App\Models\User;
use App\Services\SettingService;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\PersonalAccessToken;
use Laravel\Sanctum\Sanctum;
use PragmaRX\Google2FA\Google2FA;
use Tests\TestCase;

/** "Stay signed in", reviewing and exporting logs, and Settings › Deploy. */
class LogsAndDeployTest extends TestCase
{
    use RefreshDatabase;

    private User $boss;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesAndPermissionsSeeder::class);

        $this->boss = User::factory()->create(['name' => 'Boss', 'password' => 'boss-pass-1234']);
        $this->boss->assignRole('super-admin');
        $this->boss->forceFill(['two_factor_exempt' => true])->save();
    }

    /** The whole Deploy group, as the settings form sends it, with some values changed. */
    private function deploy(array $changes): array
    {
        return array_replace(app(SettingService::class)->group('deploy'), $changes);
    }

    public function test_stay_signed_in_gives_a_longer_token(): void
    {
        $this->postJson('/api/v1/auth/login', ['login' => $this->boss->email, 'password' => 'boss-pass-1234'])->assertOk();
        $short = PersonalAccessToken::latest('id')->first();
        $this->assertEqualsWithDelta(12, now()->diffInHours($short->expires_at), 1);

        $this->postJson('/api/v1/auth/login', ['login' => $this->boss->email, 'password' => 'boss-pass-1234', 'remember' => true])->assertOk();
        $long = PersonalAccessToken::latest('id')->first();
        $this->assertEqualsWithDelta(30, now()->diffInDays($long->expires_at), 1);
    }

    public function test_stay_signed_in_survives_the_two_step_code(): void
    {
        $this->boss->forceFill(['two_factor_exempt' => false, 'two_factor_secret' => 'JBSWY3DPEHPK3PXP', 'two_factor_confirmed_at' => now()])->save();

        $pending = $this->postJson('/api/v1/auth/login', ['login' => $this->boss->email, 'password' => 'boss-pass-1234', 'remember' => true])
            ->assertJsonPath('status', 'two_factor_required')->json('token');

        $this->withToken($pending)->postJson('/api/v1/auth/two-factor/challenge', [
            'code' => app(Google2FA::class)->getCurrentOtp('JBSWY3DPEHPK3PXP'),
        ])->assertOk()->assertJsonPath('status', 'authenticated');

        $this->assertEqualsWithDelta(30, now()->diffInDays(PersonalAccessToken::latest('id')->first()->expires_at), 1);
    }

    public function test_failed_sign_ins_can_be_reviewed_with_a_remark_and_successful_ones_are_skipped(): void
    {
        $failed = LoginHistory::create(['identifier' => 'someone@example.com', 'ip' => '1.2.3.4', 'succeeded' => false, 'reason' => 'wrong_password']);
        $ok = LoginHistory::create(['identifier' => 'boss@example.com', 'ip' => '1.2.3.4', 'succeeded' => true]);
        Sanctum::actingAs($this->boss, ['*']);

        $this->getJson('/api/v1/admin/login-history?filter[review]=to_review')->assertOk()->assertJsonCount(1, 'data');

        $this->postJson('/api/v1/admin/login-history/review', ['ids' => [$failed->id, $ok->id], 'status' => 'fixed', 'note' => 'Reset their password'])
            ->assertOk()->assertJsonPath('updated', 1);

        $this->assertSame('fixed', $failed->fresh()->review_status);
        $this->assertNull($ok->fresh()->review_status);
        $this->getJson('/api/v1/admin/login-history?filter[review]=fixed')->assertOk()
            ->assertJsonPath('data.0.review.label', 'Fixed')->assertJsonPath('data.0.review.note', 'Reset their password')->assertJsonPath('data.0.review.by', 'Boss');
        $this->getJson('/api/v1/admin/login-history?filter[review]=to_review')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_logs_export_selected_rows_as_csv_or_json(): void
    {
        $a = LoginHistory::create(['identifier' => 'a@example.com', 'succeeded' => false, 'reason' => 'wrong_password']);
        LoginHistory::create(['identifier' => 'b@example.com', 'succeeded' => true]);
        Sanctum::actingAs($this->boss, ['*']);

        $csv = $this->get("/api/v1/admin/login-history/export?format=csv&ids={$a->id}")->assertOk();
        $body = $csv->streamedContent();
        $this->assertStringContainsString('Result', $body);
        $this->assertStringContainsString('a@example.com', $body);
        $this->assertStringContainsString('Failed', $body);
        $this->assertStringNotContainsString('b@example.com', $body);

        $this->getJson('/api/v1/admin/login-history/export?format=json')->assertOk()->assertJsonPath('count', 2);
        $this->getJson('/api/v1/admin/audit-logs/export?format=json')->assertOk()->assertJsonStructure(['count', 'data']);
    }

    public function test_deploy_settings_check_each_recipient(): void
    {
        Sanctum::actingAs($this->boss, ['*']);

        $this->putJson('/api/v1/admin/settings/deploy', $this->deploy(['telegram_chat_ids' => ['not a chat']]))
            ->assertUnprocessable()->assertJsonValidationErrors('telegram_chat_ids.0');

        $this->putJson('/api/v1/admin/settings/deploy', $this->deploy([
            'auto_deploy' => true,
            'notify_channels' => ['telegram'],
            'telegram_chat_ids' => ['-1001234567890'],
            'watch_urls' => ['https://cendolsatay.my'],
        ]))->assertOk()->assertJsonPath('data.telegram_chat_ids.0', '-1001234567890');
    }

    public function test_test_alert_goes_to_each_telegram_chat(): void
    {
        config(['services.telegram.bot_token' => 'test-token']);
        Http::fake(['api.telegram.org/*' => Http::response(['ok' => true])]);
        Sanctum::actingAs($this->boss, ['*']);

        $this->postJson('/api/v1/admin/alert-channels/test')->assertUnprocessable()->assertJsonPath('code', 'NO_RECIPIENTS');

        $this->putJson('/api/v1/admin/settings/deploy', $this->deploy(['notify_channels' => ['telegram'], 'telegram_chat_ids' => ['-100111', '-100222']]))->assertOk();
        $this->postJson('/api/v1/admin/alert-channels/test')->assertOk()->assertJsonCount(2, 'results');

        Http::assertSentCount(2);
        $this->getJson('/api/v1/admin/alert-channels')->assertOk()->assertJsonPath('data.0.configured', true)->assertJsonPath('data.1.configured', false);
    }
}
