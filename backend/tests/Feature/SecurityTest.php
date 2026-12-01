<?php

namespace Tests\Feature;

use App\Models\Directory\Review;
use App\Models\Push\PushDevice;
use App\Models\User;
use App\Services\Security\Captcha;
use App\Services\Security\UploadScanner;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SecurityTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesAndPermissionsSeeder::class);
    }

    public function test_every_staff_role_needs_two_step_sign_in_by_default_but_readers_do_not(): void
    {
        config(['settings.security.require_two_factor_roles.default' => ['super-admin', 'admin', 'finance', 'editor', 'journalist', 'verifier', 'moderator']]);
        $finance = User::factory()->create();
        $finance->assignRole('finance');
        Sanctum::actingAs($finance, ['*']);
        $this->getJson('/api/v1/admin/billing/invoices')->assertForbidden()->assertJsonPath('code', 'TWO_FACTOR_SETUP_REQUIRED');

        $finance->forceFill(['two_factor_secret' => 'JBSWY3DPEHPK3PXP', 'two_factor_confirmed_at' => now()])->save();
        $this->getJson('/api/v1/admin/billing/invoices')->assertOk();

        Sanctum::actingAs(User::factory()->create(), ['*']);
        $this->getJson('/api/v1/me/reports')->assertOk();
    }

    public function test_sign_up_needs_a_passed_captcha_when_keys_are_set(): void
    {
        $this->getJson('/api/v1/settings/public')->assertJsonPath('data.captcha', null);

        config(['services.turnstile.site_key' => '1x00000000000000000000AA', 'services.turnstile.secret_key' => 'secret']);
        Http::fake([Captcha::VERIFY_URL => Http::sequence()->push(['success' => false])->push(['success' => true])]);
        $this->getJson('/api/v1/settings/public')->assertJsonPath('data.captcha.site_key', '1x00000000000000000000AA');

        $form = ['name' => 'Siti', 'email' => 'siti@example.test', 'password' => 'a-long-password', 'password_confirmation' => 'a-long-password', 'accept_terms' => true];
        $this->postJson('/api/v1/auth/register', $form)->assertStatus(422)->assertJsonPath('code', 'CAPTCHA_FAILED');
        $this->postJson('/api/v1/auth/register', $form + ['captcha_token' => 'bad'])->assertStatus(422)->assertJsonPath('code', 'CAPTCHA_FAILED');
        $this->postJson('/api/v1/auth/register', $form + ['captcha_token' => 'good'])->assertSuccessful();
        Http::assertSentCount(2);
    }

    public function test_infected_uploads_are_refused_and_an_unreachable_scanner_blocks_by_default(): void
    {
        config(['services.clamav.socket' => 'tcp://127.0.0.1:1']);
        $reader = User::factory()->create();
        Sanctum::actingAs($reader, ['*']);
        $send = fn () => $this->post('/api/v1/me/reports', ['files' => [UploadedFile::fake()->image('a.jpg')]], ['Accept' => 'application/json']);

        $this->app->instance(UploadScanner::class, new class extends UploadScanner
        {
            protected function instream(string $path): string
            {
                return 'stream: Eicar-Test-Signature FOUND';
            }
        });
        $send()->assertStatus(422)->assertJsonPath('code', 'UPLOAD_BLOCKED');

        $this->app->forgetInstance(UploadScanner::class);
        $send()->assertStatus(503)->assertJsonPath('code', 'UPLOAD_CHECK_UNAVAILABLE');

        config(['services.clamav.fail_open' => true]);
        $send()->assertStatus(422)->assertJsonPath('code', 'VALIDATION_FAILED'); // passes the scan, then the normal form checks
    }

    public function test_reader_downloads_their_data_and_closes_their_account(): void
    {
        $reader = User::factory()->create(['name' => 'Siti Reader', 'email' => 'siti@example.test']);
        $reader->assignRole('member');
        PushDevice::create(['user_id' => $reader->id, 'token' => 'ExponentPushToken[x]', 'platform' => 'ios']);
        $token = $reader->createToken('app', ['*'])->plainTextToken;

        $export = $this->withToken($token)->getJson('/api/v1/account/export')->assertOk()
            ->assertHeader('Content-Disposition')->assertJsonPath('account.email', 'siti@example.test');
        $this->assertSame([], $export->json('reviews'));

        $this->withToken($token)->deleteJson('/api/v1/account', ['password' => 'wrong'])->assertStatus(422);
        $this->withToken($token)->deleteJson('/api/v1/account', ['password' => 'password'])->assertOk();

        $closed = User::withTrashed()->find($reader->id);
        $this->assertTrue($closed->trashed());
        $this->assertSame('Closed account', $closed->name);
        $this->assertNull($closed->email);
        $this->assertSame(0, $closed->tokens()->count());
        $this->assertSame(0, PushDevice::count());
        $this->assertSame(0, Review::count());
        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/api/v1/auth/me')->assertUnauthorized();
    }

    public function test_staff_cannot_close_their_own_account(): void
    {
        $editor = User::factory()->create();
        $editor->assignRole('editor');
        Sanctum::actingAs($editor, ['*']);
        $this->deleteJson('/api/v1/account', ['password' => 'password'])->assertStatus(422)->assertJsonPath('code', 'STAFF_ACCOUNT');
        $this->assertNotNull($editor->fresh());
    }
}
