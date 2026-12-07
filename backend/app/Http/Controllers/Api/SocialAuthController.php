<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AuthService;
use App\Services\SocialSignIn;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Laravel\Socialite\Facades\Socialite;
use Symfony\Component\HttpFoundation\Cookie;
use Throwable;

/**
 * Sign in with Google, Facebook or Apple on the public site.
 *
 *   1. The site's button opens  GET  auth/social/{provider}/redirect?lang=&next=&remember=
 *      We keep a one-time "state" (10 minutes) and a cookie holding it, so the answer must come back to the same browser.
 *   2. The provider sends the reader back to  GET|POST auth/social/{provider}/callback  (Apple posts).
 *      We match or create the account and send the reader to the site's /login/social page with a one-time code (2 minutes).
 *   3. That page swaps the code for a sign-in at  POST auth/social/exchange  — the same answers as a password sign-in
 *      (two-step code first when the account has it on). Tokens never travel in a web address.
 */
class SocialAuthController extends Controller
{
    private const COOKIE = 'cs_social_state';

    public function __construct(private SocialSignIn $social, private AuthService $auth) {}

    /** GET auth/social/providers — which buttons to show. */
    public function providers(): JsonResponse
    {
        return response()->json(['data' => SocialSignIn::enabled()]);
    }

    public function redirect(Request $request, string $provider): RedirectResponse
    {
        $this->ensureEnabled($provider);
        $data = $request->validate([
            'lang' => ['nullable', 'in:en,ms,zh'],
            'next' => ['nullable', 'string', 'max:300', 'regex:#^/(?!/)[^\s\\\\]*$#'],
            'remember' => ['nullable', 'boolean'],
        ]);

        $state = Str::random(40);
        $nonce = Str::random(40);
        Cache::put("social:state:{$state}", [
            'provider' => $provider,
            'lang' => $data['lang'] ?? 'en',
            'next' => $data['next'] ?? null,
            'remember' => (bool) ($data['remember'] ?? false),
            'nonce' => $nonce,
        ], now()->addMinutes(10));

        $driver = $this->driver($provider)->with(['state' => $state]);
        if ($provider === 'apple') {
            $driver->setNonce($nonce)->scopes(['name', 'email']);
        } elseif ($provider === 'facebook') {
            $driver->scopes(['email']);
        }

        return $driver->redirect()->withCookie($this->stateCookie($request, $state, 10));
    }

    public function callback(Request $request, string $provider): RedirectResponse
    {
        $this->ensureEnabled($provider);
        $state = (string) $request->input('state');
        $saved = $state !== '' ? Cache::pull("social:state:{$state}") : null;
        $lang = $saved['lang'] ?? 'en';

        if ($request->filled('error')) {
            return $this->back($lang, ['error' => 'cancelled']);
        }
        // the answer must belong to a sign-in this browser started, for this provider
        if (! $saved || $saved['provider'] !== $provider || ! hash_equals($state, (string) $request->cookie(self::COOKIE))) {
            return $this->back($lang, ['error' => 'expired']);
        }

        try {
            $driver = $this->driver($provider);
            if ($provider === 'apple') {
                $driver->setNonce($saved['nonce']);
            }
            $found = $driver->user();
            $user = $this->social->resolve($provider, $found);
        } catch (FriendlyException $e) {
            return $this->back($lang, ['error' => $e->getMessage()]);
        } catch (Throwable $e) {
            Log::warning('Social sign-in failed', ['provider' => $provider, 'error' => $e->getMessage()]);

            return $this->back($lang, ['error' => 'failed']);
        }

        if (! $user->isActive()) {
            $this->auth->record($request, $provider.':'.$user->email, $user, false, $user->status);

            return $this->back($lang, ['error' => 'inactive']);
        }

        $code = Str::random(48);
        Cache::put("social:code:{$code}", ['user_id' => $user->id, 'provider' => $provider, 'remember' => $saved['remember']], now()->addMinutes(2));

        return $this->back($lang, array_filter(['code' => $code, 'next' => $saved['next']]))
            ->withCookie($this->stateCookie($request, '', -1));
    }

    /** POST auth/social/exchange { code, device_name } */
    public function exchange(Request $request): JsonResponse
    {
        $data = $request->validate(['code' => ['required', 'string', 'size:48'], 'device_name' => ['nullable', 'string', 'max:100']]);
        $saved = Cache::pull("social:code:{$data['code']}");
        $user = $saved ? User::find($saved['user_id']) : null;
        if (! $user || ! $user->isActive()) {
            throw new FriendlyException('That sign-in link has expired. Please try again.', 'SOCIAL_CODE_EXPIRED', 422);
        }

        $device = $data['device_name'] ?? 'web';
        $label = $saved['provider'].':'.($user->email ?? $user->id);
        if ($user->hasTwoFactorEnabled()) {
            return response()->json([
                'status' => 'two_factor_required',
                'message' => __('Enter the code from your authenticator app.'),
                'token' => $user->createToken($device, $saved['remember'] ? [AuthService::ABILITY_TWO_FACTOR, AuthService::ABILITY_REMEMBER] : [AuthService::ABILITY_TWO_FACTOR], now()->addMinutes(10))->plainTextToken,
            ]);
        }
        if (! $user->isVerified()) {
            $user->forceFill(['email_verified_at' => now()])->saveQuietly();
        }

        return response()->json($this->auth->complete($request, $user, $device, $label, $saved['remember']));
    }

    private function ensureEnabled(string $provider): void
    {
        abort_unless(in_array($provider, SocialSignIn::enabled(), true), 404);
    }

    private function driver(string $provider)
    {
        return Socialite::driver($provider)->stateless();
    }

    /** Back to the site's /login/social page in the reader's language. */
    private function back(string $lang, array $query): RedirectResponse
    {
        $base = rtrim((string) config('services.web.url'), '/');
        $path = ($lang === 'en' ? '' : "/{$lang}").'/login/social';

        return redirect()->away($base.$path.'?'.http_build_query($query));
    }

    /** Apple answers with a cross-site POST, so on https the cookie must allow that. */
    private function stateCookie(Request $request, string $value, int $minutes): Cookie
    {
        $secure = $request->isSecure();

        return Cookie::create(self::COOKIE)
            ->withValue($value)
            ->withExpires($minutes > 0 ? time() + $minutes * 60 : 1)
            ->withPath('/api/v1/auth/social')
            ->withSecure($secure)
            ->withHttpOnly(true)
            ->withSameSite($secure ? 'none' : 'lax');
    }
}
