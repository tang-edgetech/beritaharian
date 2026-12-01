<?php

namespace App\Services\Security;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Cloudflare Turnstile: the "are you a person" check on sign-up, forgotten password, reports and new places.
 * Switched on by setting TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY; with no keys, nothing is checked.
 */
class Captcha
{
    public const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

    public function enabled(): bool
    {
        return (bool) (config('services.turnstile.site_key') && config('services.turnstile.secret_key'));
    }

    /** What the website and the app need to show the check. */
    public function publicConfig(): ?array
    {
        return $this->enabled() ? ['provider' => 'turnstile', 'site_key' => config('services.turnstile.site_key')] : null;
    }

    public function verify(?string $token, ?string $ip = null): bool
    {
        if (! $this->enabled()) {
            return true;
        }
        if (! $token || strlen($token) > 2048) {
            return false;
        }
        $response = Http::asForm()->timeout(10)->post(self::VERIFY_URL, array_filter([
            'secret' => config('services.turnstile.secret_key'),
            'response' => $token,
            'remoteip' => $ip,
        ]));
        if (! $response->successful()) {
            Log::warning('Captcha check unavailable', ['status' => $response->status()]);

            return (bool) config('services.turnstile.fail_open');
        }

        return (bool) $response->json('success');
    }
}
