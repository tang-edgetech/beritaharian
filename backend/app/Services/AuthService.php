<?php

namespace App\Services;

use App\Exceptions\FriendlyException;
use App\Http\Resources\UserResource;
use App\Models\LoginHistory;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;

/**
 * Sign-in is a short sequence of steps. Each unfinished step hands out a token that can only
 * do that step (Sanctum abilities):
 *   verify-account  -> may only send/check the account verification code
 *   two-factor      -> may only answer the two-step sign-in challenge
 *   *               -> full access
 */
class AuthService
{
    public const ABILITY_VERIFY = 'account:verify';

    public const ABILITY_TWO_FACTOR = 'auth:two-factor';

    /** Carried by the unfinished-step tokens when "Stay signed in" was ticked, so the final token gets the long lifetime. */
    public const ABILITY_REMEMBER = 'auth:remember';

    public function __construct(private SettingService $settings) {}

    public function findByLogin(string $login): ?User
    {
        $login = trim($login);

        if (str_contains($login, '@')) {
            return User::where('email', mb_strtolower($login))->first();
        }
        // a username always starts with a letter; anything else is treated as a phone number
        if (preg_match('/^[a-z]/i', $login)) {
            return User::where('username', mb_strtolower($login))->first();
        }

        return User::where('phone', $this->normalisePhone($login))->first();
    }

    /** Malaysian numbers stored as +60XXXXXXXXX. */
    public function normalisePhone(?string $phone): ?string
    {
        if (! $phone) {
            return null;
        }
        $digits = preg_replace('/\D+/', '', $phone);
        if (str_starts_with($digits, '0')) {
            $digits = '6'.$digits;
        }

        return '+'.$digits;
    }

    public function attempt(Request $request, string $login, string $password, string $device, bool $remember = false): array
    {
        $maxAttempts = (int) $this->settings->get('security', 'max_login_attempts', 5);
        $lockMinutes = (int) $this->settings->get('security', 'lockout_minutes', 15);
        $key = 'login:'.mb_strtolower($login).'|'.$request->ip();

        if (RateLimiter::tooManyAttempts($key, $maxAttempts)) {
            $minutes = (int) ceil(RateLimiter::availableIn($key) / 60);
            $this->record($request, $login, null, false, 'locked');
            throw new FriendlyException(trans_choice('Too many sign-in attempts. Please try again in :count minute.|Too many sign-in attempts. Please try again in :count minutes.', $minutes), 'LOGIN_LOCKED', 429);
        }

        $user = $this->findByLogin($login);

        if (! $user || ! Hash::check($password, $user->password)) {
            RateLimiter::hit($key, $lockMinutes * 60);
            $this->record($request, $login, $user, false, 'wrong_password');
            throw new FriendlyException("That email or phone and password don't match. Please try again.", 'INVALID_CREDENTIALS', 422);
        }

        if (! $user->isActive()) {
            $this->record($request, $login, $user, false, $user->status);
            throw new FriendlyException('This account is not active. Please contact us if you think this is a mistake.', 'ACCOUNT_INACTIVE', 403);
        }

        RateLimiter::clear($key);

        if (! $user->isVerified()) {
            return [
                'status' => 'verification_required',
                'message' => __('Please confirm your account to continue.'),
                'token' => $user->createToken($device, $this->stepAbilities(self::ABILITY_VERIFY, $remember), now()->addHour())->plainTextToken,
                'destination' => $this->maskEmail($user->email),
            ];
        }

        if ($user->hasTwoFactorEnabled()) {
            return [
                'status' => 'two_factor_required',
                'message' => __('Enter the code from your authenticator app.'),
                'token' => $user->createToken($device, $this->stepAbilities(self::ABILITY_TWO_FACTOR, $remember), now()->addMinutes(10))->plainTextToken,
            ];
        }

        return $this->complete($request, $user, $device, $login, $remember);
    }

    /** Abilities for an unfinished-step token, remembering whether "Stay signed in" was ticked. */
    private function stepAbilities(string $ability, bool $remember): array
    {
        return $remember ? [$ability, self::ABILITY_REMEMBER] : [$ability];
    }

    /** Whether the unfinished-step token in use was issued with "Stay signed in". */
    public static function remembered(User $user): bool
    {
        return in_array(self::ABILITY_REMEMBER, $user->currentAccessToken()?->abilities ?? [], true);
    }

    /**
     * Final step: full-access token. It lasts token_lifetime_hours, or remember_days with "Stay signed in".
     */
    public function complete(Request $request, User $user, string $device, ?string $login = null, bool $remember = false): array
    {
        $hours = $remember
            ? 24 * (int) $this->settings->get('security', 'remember_days', 30)
            : (int) $this->settings->get('security', 'token_lifetime_hours', 12);

        $user->forceFill(['last_login_at' => now(), 'last_login_ip' => $request->ip()])->saveQuietly();
        $this->record($request, $login ?? ($user->email ?? $user->phone ?? $user->username), $user, true);

        return [
            'status' => 'authenticated',
            'message' => __('Welcome back, :name.', ['name' => $user->name]),
            'token' => $user->createToken($device, ['*'], now()->addHours($hours))->plainTextToken,
            'two_factor_setup_required' => ! $user->hasTwoFactorEnabled() && $user->twoFactorRequired(),
            'password_change_required' => $user->password_change_required,
            'user' => new UserResource($user->load(['profile', 'roles'])),
        ];
    }

    public function record(Request $request, string $identifier, ?User $user, bool $succeeded, ?string $reason = null): void
    {
        LoginHistory::create([
            'user_id' => $user?->id,
            'identifier' => mb_substr($identifier, 0, 255),
            'ip' => $request->ip(),
            'user_agent' => mb_substr((string) $request->userAgent(), 0, 500),
            'succeeded' => $succeeded,
            'reason' => $reason,
        ]);
    }

    public function maskEmail(?string $email): ?string
    {
        if (! $email || ! str_contains($email, '@')) {
            return null;
        }
        [$name, $domain] = explode('@', $email, 2);

        return mb_substr($name, 0, 2).str_repeat('•', max(1, mb_strlen($name) - 2)).'@'.$domain;
    }
}
