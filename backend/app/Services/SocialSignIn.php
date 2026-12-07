<?php

namespace App\Services;

use App\Exceptions\FriendlyException;
use App\Models\SocialAccount;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Socialite\Contracts\User as ProviderUser;

/**
 * Matches a Google, Facebook or Apple sign-in to an account:
 *   1. a sign-in already linked to an account → that account
 *   2. otherwise an account with the same e-mail, only when the provider has confirmed that e-mail → link it
 *   3. otherwise a new reader account, already confirmed (the provider checked the e-mail)
 */
class SocialSignIn
{
    /** Providers with their keys set; only these get a button. */
    public static function enabled(): array
    {
        return array_values(array_filter(SocialAccount::PROVIDERS, fn (string $p) => match ($p) {
            'apple' => filled(config('services.apple.client_id')) && filled(config('services.apple.team_id'))
                && filled(config('services.apple.key_id')) && filled(config('services.apple.private_key')),
            default => filled(config("services.{$p}.client_id")) && filled(config("services.{$p}.client_secret")),
        }));
    }

    public function resolve(string $provider, ProviderUser $found): User
    {
        $id = (string) $found->getId();
        $email = $found->getEmail() ? mb_strtolower(trim($found->getEmail())) : null;

        $linked = SocialAccount::where('provider', $provider)->where('provider_user_id', $id)->with('user')->first();
        if ($linked?->user) {
            $linked->update(['last_used_at' => now(), 'email' => $email ?? $linked->email]);

            return $linked->user;
        }

        if (! $email) {
            throw new FriendlyException('no_email', 'SOCIAL_NO_EMAIL', 422);
        }

        $existing = User::where('email', $email)->first();
        if ($existing) {
            if (! $this->emailConfirmed($provider, $found)) {
                throw new FriendlyException('unconfirmed_email', 'SOCIAL_UNCONFIRMED', 422);
            }
            $this->link($existing, $provider, $id, $email);
            if (! $existing->email_verified_at) {
                $existing->forceFill(['email_verified_at' => now()])->saveQuietly();
            }

            return $existing;
        }

        return DB::transaction(function () use ($provider, $found, $id, $email) {
            $user = User::create([
                'name' => Str::limit(trim((string) $found->getName()) ?: Str::before($email, '@'), 120, ''),
                'email' => $email,
                // never used: they sign in with the provider, or set a password through "Forgot password"
                'password' => Str::random(64),
                'status' => User::STATUS_ACTIVE,
            ]);
            if ($this->emailConfirmed($provider, $found)) {
                $user->forceFill(['email_verified_at' => now()])->saveQuietly();
            }
            $user->profile()->update(['preferred_locale' => app()->getLocale()]);
            $user->assignRole('member');
            $this->link($user, $provider, $id, $email);

            return $user;
        });
    }

    private function link(User $user, string $provider, string $id, ?string $email): void
    {
        SocialAccount::updateOrCreate(
            ['user_id' => $user->id, 'provider' => $provider],
            ['provider_user_id' => $id, 'email' => $email, 'last_used_at' => now()],
        );
    }

    /** Whether the provider says it checked the e-mail belongs to this person. Facebook only shares confirmed e-mails. */
    private function emailConfirmed(string $provider, ProviderUser $found): bool
    {
        $raw = method_exists($found, 'getRaw') ? $found->getRaw() : [];
        $flag = $raw['email_verified'] ?? $raw['verified_email'] ?? null;

        return match ($provider) {
            'facebook' => true,
            default => $flag === true || $flag === 'true' || $flag === 1,
        };
    }
}
