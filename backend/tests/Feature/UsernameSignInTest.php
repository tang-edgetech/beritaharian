<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\LaunchCheck;
use Database\Seeders\PrimaryAdminSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Arr;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class UsernameSignInTest extends TestCase
{
    use RefreshDatabase;

    private const SEED_VARS = ['SEED_ADMIN_USERNAME', 'SEED_ADMIN_EMAIL', 'SEED_ADMIN_PASSWORD'];

    private array $saved = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesAndPermissionsSeeder::class);
        // test the built-in defaults, not whatever the local .env sets
        foreach (self::SEED_VARS as $name) {
            $this->saved[$name] = [$_ENV[$name] ?? null, $_SERVER[$name] ?? null, getenv($name)];
            $_ENV[$name] = $_SERVER[$name] = '';
            putenv("{$name}=");
        }
    }

    protected function tearDown(): void
    {
        foreach ($this->saved as $name => [$env, $server, $get]) {
            $env === null ? Arr::forget($_ENV, $name) : $_ENV[$name] = $env;
            $server === null ? Arr::forget($_SERVER, $name) : $_SERVER[$name] = $server;
            $get === false ? putenv($name) : putenv("{$name}={$get}");
        }
        parent::tearDown();
    }

    public function test_primary_account_signs_in_with_username_and_must_choose_a_new_password(): void
    {
        $this->seed(PrimaryAdminSeeder::class);
        $admin = User::where('username', 'super-admin')->firstOrFail();
        $this->assertTrue($admin->hasRole('super-admin'));
        $this->assertTrue($admin->password_change_required);

        // usernames are not case-sensitive; super admins need two-step sign-in, so turn it off for this test
        config(['settings.security.require_two_factor_roles.default' => []]);
        $result = $this->postJson('/api/v1/auth/login', ['login' => 'Super-Admin', 'password' => 'Admin@1234'])
            ->assertOk()->assertJsonPath('status', 'authenticated')->assertJsonPath('password_change_required', true)->json();

        $token = $result['token'];
        $this->withToken($token)->getJson('/api/v1/admin/users')->assertForbidden()->assertJsonPath('code', 'PASSWORD_CHANGE_REQUIRED');
        $this->withToken($token)->getJson('/api/v1/auth/me')->assertOk()->assertJsonPath('password_change_required', true);

        $this->withToken($token)->putJson('/api/v1/account/password', [
            'current_password' => 'Admin@1234', 'password' => 'a-much-better-pass', 'password_confirmation' => 'a-much-better-pass',
        ])->assertOk();

        $this->assertFalse($admin->fresh()->password_change_required);
        $this->withToken($token)->getJson('/api/v1/admin/users')->assertOk();
    }

    public function test_seeder_only_adds_the_username_to_an_existing_primary_account(): void
    {
        $existing = User::factory()->create(['email' => 'boss@example.com', 'password' => 'their-own-password']);
        $existing->assignRole('super-admin');

        $this->seed(PrimaryAdminSeeder::class);
        $this->seed(PrimaryAdminSeeder::class); // running again changes nothing

        $existing->refresh();
        $this->assertSame('super-admin', $existing->username);
        $this->assertFalse($existing->password_change_required);
        $this->assertSame(1, User::role('super-admin')->count());
    }

    public function test_launch_check_fails_while_the_default_password_is_in_use(): void
    {
        $this->seed(PrimaryAdminSeeder::class);
        $row = collect(app(LaunchCheck::class)->run())->firstWhere('item', 'Default admin password changed');
        $this->assertSame(LaunchCheck::FAIL, $row['status']);
    }

    public function test_staff_usernames_are_checked_and_unique(): void
    {
        $this->seed(PrimaryAdminSeeder::class);
        $admin = User::where('username', 'super-admin')->firstOrFail();
        $admin->forceFill(['password_change_required' => false])->save();
        config(['settings.security.require_two_factor_roles.default' => []]);
        Sanctum::actingAs($admin, ['*']);

        $base = ['name' => 'Aisyah', 'email' => 'aisyah@example.com', 'password' => 'long-enough-pass', 'status' => 'active', 'roles' => ['editor']];
        $this->postJson('/api/v1/admin/users', $base + ['username' => '0123456'])->assertUnprocessable()->assertJsonValidationErrors('username');
        $this->postJson('/api/v1/admin/users', $base + ['username' => 'super-admin'])->assertUnprocessable()->assertJsonValidationErrors('username');
        $this->postJson('/api/v1/admin/users', $base + ['username' => 'Aisyah.Editor'])->assertCreated()->assertJsonPath('data.username', 'aisyah.editor');

        $aisyah = User::where('email', 'aisyah@example.com')->firstOrFail();
        // saving without the username field keeps it
        $this->putJson("/api/v1/admin/users/{$aisyah->ulid}", collect($base)->except('password')->all())->assertOk();
        $this->assertSame('aisyah.editor', $aisyah->fresh()->username);

        auth()->forgetGuards();
        $this->postJson('/api/v1/auth/login', ['login' => 'aisyah.editor', 'password' => 'long-enough-pass'])->assertOk();
    }
}
