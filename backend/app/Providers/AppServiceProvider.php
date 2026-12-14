<?php

namespace App\Providers;

use App\Models\User;
use App\Services\Payments\GatewayKeys;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Middleware\TrustProxies;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use SocialiteProviders\Apple\AppleExtendSocialite;
use SocialiteProviders\Manager\SocialiteWasCalled;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        // One read of the saved gateway keys per request (or queued job)
        $this->app->scoped(GatewayKeys::class);
    }

    public function boot(): void
    {
        // Behind a load balancer, proxy or CDN: trust its X-Forwarded-* headers so rate limits,
        // sign-in logs and the admin IP list see the visitor's real address (TRUSTED_PROXIES).
        if ($proxies = config('app.trusted_proxies')) {
            TrustProxies::at($proxies === '*' ? '*' : array_map('trim', explode(',', $proxies)));
        }

        // Sign in with Apple comes from the SocialiteProviders package.
        Event::listen(SocialiteWasCalled::class, [AppleExtendSocialite::class, 'handle']);

        // Super admins pass every permission check.
        Gate::before(fn (User $user) => $user->hasRole('super-admin') ? true : null);

        // Sign-in, sign-up and code endpoints: 20 requests a minute per IP.
        RateLimiter::for('auth', fn (Request $request) => Limit::perMinute(20)->by($request->ip()));

        // Public reading: generous for people, still stops scrapers hammering the API.
        RateLimiter::for('public', fn (Request $request) => Limit::perMinute(240)->by($request->ip()));
        RateLimiter::for('views', fn (Request $request) => Limit::perMinute(30)->by($request->ip()));
        // partner API: per key (falls back to IP before the key is checked); 120 calls a minute, 20 stories a minute
        RateLimiter::for('partner', fn (Request $request) => Limit::perMinute(120)->by('partner:'.($request->bearerToken() ? substr(hash('sha256', (string) $request->bearerToken()), 0, 16) : $request->ip())));
        RateLimiter::for('partner-write', fn (Request $request) => Limit::perMinute(20)->by('partner-write:'.substr(hash('sha256', (string) $request->bearerToken()), 0, 16)));
    }
}
