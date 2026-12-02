<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** First-sign-in password change for accounts an admin created, and the admin-only switch for two-step sign-in. */
class AdminAccountRulesTest extends TestCase
{
    use RefreshDatabase;

    private User $boss;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesAndPermissionsSeeder::class);

        $this->boss = User::factory()->create(['name' => 'Boss']);
        $this->boss->assignRole('super-admin');
        $this->boss->forceFill(['two_factor_secret' => 'JBSWY3DPEHPK3PXP', 'two_factor_confirmed_at' => now()])->save();
    }

    public function test_account_created_by_an_admin_must_choose_a_new_password(): void
    {
        Sanctum::actingAs($this->boss, ['*']);

        $id = $this->postJson('/api/v1/admin/users', [
            'name' => 'Mei Ling',
            'email' => 'meiling@example.com',
            'password' => 'given-by-admin-1',
            'status' => 'active',
            'roles' => ['member'],
            'mark_verified' => true,
        ])->assertCreated()->assertJsonPath('data.password_change_required', true)->json('data.id');

        $this->assertTrue(User::where('ulid', $id)->first()->password_change_required);
    }

    public function test_people_who_register_themselves_are_not_asked_to_change_their_password(): void
    {
        $this->postJson('/api/v1/auth/register', [
            'name' => 'Farid',
            'email' => 'farid@example.com',
            'password' => 'nasi-lemak-2026',
            'password_confirmation' => 'nasi-lemak-2026',
            'accept_terms' => true,
        ])->assertSuccessful();

        $this->assertFalse(User::where('email', 'farid@example.com')->first()->password_change_required);
    }

    public function test_password_reset_by_an_admin_must_be_replaced_but_your_own_does_not(): void
    {
        $staff = User::factory()->create();
        $staff->assignRole('admin');
        Sanctum::actingAs($this->boss, ['*']);

        $this->putJson("/api/v1/admin/users/{$staff->ulid}", [
            'name' => $staff->name,
            'email' => $staff->email,
            'password' => 'new-from-admin-1',
            'status' => 'active',
        ])->assertOk();
        $this->assertTrue($staff->fresh()->password_change_required);

        $this->putJson("/api/v1/admin/users/{$this->boss->ulid}", [
            'name' => $this->boss->name,
            'email' => $this->boss->email,
            'password' => 'my-own-choice-1',
            'status' => 'active',
        ])->assertOk();
        $this->assertFalse($this->boss->fresh()->password_change_required);
    }

    public function test_staff_cannot_turn_off_two_step_sign_in_themselves(): void
    {
        $staff = User::factory()->create(['password' => 'staff-pass-123']);
        $staff->assignRole('admin');
        $staff->forceFill(['two_factor_secret' => 'JBSWY3DPEHPK3PXP', 'two_factor_confirmed_at' => now()])->save();
        Sanctum::actingAs($staff, ['*']);

        $this->deleteJson('/api/v1/account/two-factor', ['password' => 'staff-pass-123'])
            ->assertForbidden()->assertJsonPath('code', 'TWO_FACTOR_REQUIRED_BY_ROLE');
        $this->assertTrue($staff->fresh()->hasTwoFactorEnabled());
    }

    public function test_admin_turns_two_step_sign_in_off_for_one_person_and_back_on(): void
    {
        $staff = User::factory()->create();
        $staff->assignRole('admin');
        $staff->forceFill(['two_factor_secret' => 'JBSWY3DPEHPK3PXP', 'two_factor_confirmed_at' => now()])->save();
        Sanctum::actingAs($this->boss, ['*']);

        $this->putJson("/api/v1/admin/users/{$staff->ulid}/two-factor-requirement", ['required' => false])
            ->assertOk()->assertJsonPath('data.two_factor_required', false)->assertJsonPath('data.two_factor_enabled', false);
        $this->assertFalse($staff->fresh()->twoFactorRequired());

        // without the requirement they can use the admin with a password only
        Sanctum::actingAs($staff->fresh(), ['*']);
        $this->getJson('/api/v1/auth/me')->assertOk()->assertJsonPath('two_factor_setup_required', false);

        Sanctum::actingAs($this->boss, ['*']);
        $this->putJson("/api/v1/admin/users/{$staff->ulid}/two-factor-requirement", ['required' => true])
            ->assertOk()->assertJsonPath('data.two_factor_required', true);

        Sanctum::actingAs($staff->fresh(), ['*']);
        $this->getJson('/api/v1/auth/me')->assertOk()->assertJsonPath('two_factor_setup_required', true);
    }

    public function test_admins_cannot_switch_off_their_own_requirement(): void
    {
        Sanctum::actingAs($this->boss, ['*']);

        $this->putJson("/api/v1/admin/users/{$this->boss->ulid}/two-factor-requirement", ['required' => false])
            ->assertStatus(422)->assertJsonPath('code', 'CANNOT_CHANGE_SELF');
        $this->assertTrue($this->boss->fresh()->hasTwoFactorEnabled());
    }
}
