<?php

namespace App\Services;

use App\Exceptions\FriendlyException;
use App\Models\Civic\Incident;
use App\Models\Directory\Business;
use App\Models\Directory\BusinessClaim;
use App\Models\Directory\Review;
use App\Models\Push\PushDevice;
use App\Models\User;
use App\Services\Civic\IncidentService;
use App\Services\Directory\BusinessService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * PDPA requests from readers: a copy of their data, and closing their account.
 *
 * Closing keeps what others rely on but removes the person from it:
 *  - name, email, phone, password and two-step sign-in are wiped and the account is closed;
 *  - their reviews come off the site (ratings are recounted);
 *  - reports not yet picked up are withdrawn and their files deleted; reports staff are already
 *    working on stay for the team (and police hand-overs) until the normal retention clean-up,
 *    but no longer show who sent them;
 *  - claims still waiting are dropped with their documents; phones and sign-ins are removed.
 * Staff accounts and people who manage a place are asked to contact us instead.
 */
class AccountClosure
{
    public function __construct(private IncidentService $incidents, private BusinessService $businesses) {}

    public function export(User $user): array
    {
        $user->loadMissing('profile');

        return [
            'exported_at' => now()->toIso8601String(),
            'account' => [
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
                'email_verified_at' => $user->email_verified_at?->toIso8601String(),
                'two_step_sign_in' => $user->hasTwoFactorEnabled(),
                'created_at' => $user->created_at?->toIso8601String(),
                'last_login_at' => $user->last_login_at?->toIso8601String(),
                'roles' => $user->getRoleNames()->values()->all(),
            ],
            'profile' => $user->profile?->only(['display_name', 'user_type', 'preferred_locale', 'bio', 'notification_prefs']),
            'reviews' => Review::withTrashed()->where('user_id', $user->id)->with('business:id,name')->get()->map(fn (Review $r) => [
                'place' => $r->business?->name,
                'rating' => $r->rating,
                'title' => $r->title,
                'body' => $r->body,
                'visited_on' => $r->visited_on?->toDateString(),
                'status' => $r->status,
                'created_at' => $r->created_at?->toIso8601String(),
            ])->all(),
            'reports' => Incident::where('reporter_id', $user->id)->with('updates')->get()->map(fn (Incident $i) => [
                'reference' => $i->reference_no,
                'title' => $i->title,
                'description' => $i->description,
                'address' => $i->address,
                'latitude' => $i->latitude,
                'longitude' => $i->longitude,
                'occurred_at' => $i->occurred_at?->toIso8601String(),
                'status' => $i->status,
                'created_at' => $i->created_at?->toIso8601String(),
                'messages' => $i->updates->where('visible_to_reporter', true)->filter(fn ($u) => $u->body)->map(fn ($u) => ['at' => $u->created_at?->toIso8601String(), 'message' => $u->body])->values()->all(),
            ])->all(),
            'place_claims' => BusinessClaim::where('user_id', $user->id)->with('business:id,name')->get()->map(fn (BusinessClaim $c) => [
                'place' => $c->business?->name,
                'role' => $c->role,
                'ssm_number' => $c->ssm_number,
                'phone' => $c->phone,
                'status' => $c->status,
                'created_at' => $c->created_at?->toIso8601String(),
            ])->all(),
            'places_managed' => Business::whereHas('members', fn ($q) => $q->where('user_id', $user->id))->pluck('name')->all(),
            'sign_ins' => $user->loginHistories()->latest()->limit(100)->get()->map(fn ($h) => $h->only(['ip', 'user_agent', 'succeeded', 'created_at']))->all(),
            'devices' => $user->tokens()->get(['name', 'last_used_at', 'created_at'])->map->only(['name', 'last_used_at', 'created_at'])->all(),
            'notification_phones' => PushDevice::where('user_id', $user->id)->get(['platform', 'created_at'])->map->only(['platform', 'created_at'])->all(),
        ];
    }

    public function close(User $user): void
    {
        if ($user->can('admin.access')) {
            throw new FriendlyException('Staff accounts are closed by an admin. Please ask your admin.', 'STAFF_ACCOUNT');
        }
        if (Business::whereHas('members', fn ($q) => $q->where('user_id', $user->id))->exists()) {
            throw new FriendlyException('You manage a place on Cendol Satay. Please contact us to hand it over first, then you can close your account.', 'MANAGES_PLACES');
        }

        DB::transaction(function () use ($user) {
            // reviews come off the site
            $businessIds = Review::where('user_id', $user->id)->pluck('business_id')->unique();
            Review::where('user_id', $user->id)->where('status', '!=', Review::REMOVED)->update([
                'status' => Review::REMOVED, 'moderation_note' => 'Removed when the writer closed their account.', 'moderated_at' => now(),
            ]);
            Business::whereIn('id', $businessIds)->get()->each(fn (Business $b) => $this->businesses->refreshRating($b));

            // reports nobody has picked up yet are withdrawn, with their files
            Incident::where('reporter_id', $user->id)->whereIn('status', [Incident::NEW, Incident::NEEDS_INFO])->get()
                ->each(fn (Incident $i) => $this->incidents->withdraw($i, $user));

            BusinessClaim::where('user_id', $user->id)->where('status', '!=', BusinessClaim::APPROVED)->get()->each(function (BusinessClaim $claim) {
                if ($claim->document_path) {
                    Storage::disk('local')->delete($claim->document_path);
                }
                $claim->delete();
            });

            PushDevice::where('user_id', $user->id)->delete();
            $user->otpCodes()->delete();
            $user->tokens()->delete();
            $user->profile()?->update(['display_name' => null, 'avatar_path' => null, 'bio' => null, 'notification_prefs' => null]);

            activity('account')->performedOn($user)->causedBy($user)->event('closed')->log('Reader closed their account');

            $user->forceFill([
                'name' => 'Closed account',
                'email' => null,
                'phone' => null,
                'email_verified_at' => null,
                'phone_verified_at' => null,
                'password' => Str::random(64),
                'two_factor_secret' => null,
                'two_factor_recovery_codes' => null,
                'two_factor_confirmed_at' => null,
                'remember_token' => null,
                'status' => 'closed',
                'last_login_ip' => null,
            ])->saveQuietly();
            $user->delete();
        });
    }
}
