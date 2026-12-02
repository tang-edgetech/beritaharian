<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * The primary account: username "super-admin" (SEED_ADMIN_USERNAME), signing in with
 * SEED_ADMIN_PASSWORD or, when that is empty, the default password "Admin@1234".
 *
 * The default password is only for the first sign-in: the account must choose a new one
 * (and turn on two-step sign-in) before it can use the admin, and the launch check fails
 * while it is still in use. Running this again never changes an existing password.
 */
class PrimaryAdminSeeder extends Seeder
{
    public const DEFAULT_USERNAME = 'super-admin';

    public const DEFAULT_PASSWORD = 'Admin@1234';

    public function run(): void
    {
        $username = mb_strtolower((string) (env('SEED_ADMIN_USERNAME') ?: self::DEFAULT_USERNAME));
        $email = env('SEED_ADMIN_EMAIL') ? mb_strtolower((string) env('SEED_ADMIN_EMAIL')) : null;
        $password = (string) (env('SEED_ADMIN_PASSWORD') ?: self::DEFAULT_PASSWORD);

        if (User::withTrashed()->where('username', $username)->exists()) {
            return;
        }

        // an existing primary account (set up before usernames) just gets the username
        $existing = ($email ? User::where('email', $email)->first() : null)
            ?? User::role('super-admin')->whereNull('username')->orderBy('id')->first();
        if ($existing) {
            $existing->forceFill(['username' => $username])->save();
            $this->command?->info("Primary account {$existing->email} can now also sign in as \"{$username}\".");

            return;
        }

        $admin = User::create([
            'name' => env('SEED_ADMIN_NAME', 'Super Admin'),
            'username' => $username,
            'email' => $email,
            'password' => $password,
        ]);
        $admin->forceFill([
            'email_verified_at' => now(),
            'password_change_required' => $password === self::DEFAULT_PASSWORD,
        ])->save();
        $admin->assignRole('super-admin');
        $this->command?->info("Primary account created: sign in as \"{$username}\".");
    }
}
