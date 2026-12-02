<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Services\AccountClosure;
use App\Services\SettingService;
use App\Services\TwoFactorService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** The signed-in person's own profile, password, two-step sign-in and devices. */
class AccountController extends Controller
{
    public function __construct(private TwoFactorService $twoFactor) {}

    /** GET /account/export: a copy of everything we hold about you, as a JSON file (PDPA). */
    public function export(Request $request, AccountClosure $closure): JsonResponse
    {
        activity('account')->causedBy($request->user())->event('exported')->log('Downloaded a copy of their data');

        return response()->json($closure->export($request->user()), 200, [
            'Content-Disposition' => 'attachment; filename="cendol-satay-my-data-'.now()->format('Y-m-d').'.json"',
        ], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    /** DELETE /account { password }: close your account for good (PDPA). */
    public function close(Request $request, AccountClosure $closure): JsonResponse
    {
        $request->validate(['password' => ['required', 'current_password']], [
            'password.required' => __('Please type your password to confirm.'),
            'password.current_password' => __('That password is not right.'),
        ]);
        $closure->close($request->user());

        return response()->json(['message' => __('Your account is closed and your personal details have been removed. Thank you for being part of Cendol Satay.')]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'display_name' => ['nullable', 'string', 'max:60'],
            'user_type' => ['nullable', Rule::in(['local', 'tourist'])],
            'preferred_locale' => ['nullable', Rule::in(['en', 'ms', 'zh'])],
            'bio' => ['nullable', 'string', 'max:500'],
        ]);
        $user = $request->user();

        $user->update(['name' => $data['name']]);
        $user->profile()->update(collect($data)->except('name')->all());

        return response()->json([
            'message' => __('Your profile is saved.'),
            'user' => new UserResource($user->fresh(['profile', 'roles'])),
        ]);
    }

    /** PUT account/language: the language for this reader's emails and app notifications (the site's switcher calls it too). */
    public function updateLanguage(Request $request): JsonResponse
    {
        $data = $request->validate(['locale' => ['required', Rule::in(config('app.locales'))]]);
        $user = $request->user();
        $user->profile()->updateOrCreate([], ['preferred_locale' => $data['locale']]);

        return response()->json([
            'message' => __('Language saved.'),
            'user' => new UserResource($user->fresh(['profile', 'roles'])),
        ]);
    }

    public function updatePassword(Request $request, SettingService $settings): JsonResponse
    {
        $data = $request->validate([
            'current_password' => ['required', 'current_password'],
            'password' => ['required', 'string', 'confirmed', 'different:current_password', 'min:'.$settings->get('security', 'password_min_length', 10)],
        ], [
            'current_password.current_password' => __('Your current password is not right.'),
            'password.different' => __('Please choose a password you have not used here before.'),
        ]);
        $user = $request->user();

        $user->forceFill(['password' => $data['password'], 'password_change_required' => false])->save();
        // stay signed in here, sign out everywhere else
        $user->tokens()->where('id', '!=', $user->currentAccessToken()->id)->delete();
        activity('auth')->performedOn($user)->causedBy($user)->event('password_changed')->log('Changed own password');

        return response()->json(['message' => __('Password changed. Other devices have been signed out.')]);
    }

    public function twoFactorBegin(Request $request): JsonResponse
    {
        $user = $request->user();
        if ($user->hasTwoFactorEnabled()) {
            throw new FriendlyException('Two-step sign-in is already on.', 'TWO_FACTOR_ALREADY_ON', 409);
        }

        return response()->json($this->twoFactor->begin($user));
    }

    public function twoFactorConfirm(Request $request): JsonResponse
    {
        $data = $request->validate(['code' => ['required', 'string', 'max:10']]);
        $codes = $this->twoFactor->confirm($request->user(), $data['code']);
        activity('auth')->performedOn($request->user())->causedBy($request->user())->event('two_factor_enabled')->log('Turned on two-step sign-in');

        return response()->json([
            'message' => __('Two-step sign-in is on. Save your recovery codes somewhere safe.'),
            'recovery_codes' => $codes,
        ]);
    }

    public function twoFactorDisable(Request $request): JsonResponse
    {
        $request->validate(['password' => ['required', 'current_password']], [
            'password.current_password' => __('That password is not right.'),
        ]);
        $user = $request->user();

        $required = app(SettingService::class)->get('security', 'require_two_factor_roles', []);
        if ($user->hasAnyRole($required)) {
            throw new FriendlyException('Your role requires two-step sign-in, so it cannot be turned off.', 'TWO_FACTOR_REQUIRED_BY_ROLE', 403);
        }

        $this->twoFactor->disable($user);
        activity('auth')->performedOn($user)->causedBy($user)->event('two_factor_disabled')->log('Turned off two-step sign-in');

        return response()->json(['message' => __('Two-step sign-in is off. We recommend turning it back on.')]);
    }

    public function recoveryCodes(Request $request): JsonResponse
    {
        $request->validate(['password' => ['required', 'current_password']], [
            'password.current_password' => __('That password is not right.'),
        ]);

        return response()->json([
            'message' => __('New recovery codes created. The old ones no longer work.'),
            'recovery_codes' => $this->twoFactor->regenerateRecoveryCodes($request->user()),
        ]);
    }

    public function sessions(Request $request): JsonResponse
    {
        $current = $request->user()->currentAccessToken()->id;

        $sessions = $request->user()->tokens()
            ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->latest('last_used_at')
            ->get()
            ->filter(fn ($token) => in_array('*', $token->abilities, true))
            ->map(fn ($token) => [
                'id' => $token->id,
                'device' => $token->name,
                'is_current' => $token->id === $current,
                'last_used_at' => $token->last_used_at?->toIso8601String(),
                'created_at' => $token->created_at->toIso8601String(),
                'expires_at' => $token->expires_at?->toIso8601String(),
            ])
            ->values();

        return response()->json(['data' => $sessions]);
    }

    public function revokeSession(Request $request, int $id): JsonResponse
    {
        $deleted = $request->user()->tokens()->where('id', $id)->delete();
        if (! $deleted) {
            throw new FriendlyException('That device is already signed out.', 'NOT_FOUND', 404);
        }

        return response()->json(['message' => __('That device has been signed out.')]);
    }

    public function revokeOtherSessions(Request $request): JsonResponse
    {
        $user = $request->user();
        $count = $user->tokens()->where('id', '!=', $user->currentAccessToken()->id)->delete();

        return response()->json(['message' => $count ? trans_choice('Signed out of :count other device.|Signed out of :count other devices.', $count) : __('No other devices were signed in.')]);
    }
}
