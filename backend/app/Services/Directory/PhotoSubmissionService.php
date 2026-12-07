<?php

namespace App\Services\Directory;

use App\Exceptions\FriendlyException;
use App\Models\Directory\Business;
use App\Models\Directory\PhotoSubmission;
use App\Models\User;
use App\Services\MediaService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Photos readers send for a place: checked on upload (PhotoQuality), kept hidden until staff approve them,
 * then shown on the place page under "Photos from visitors" with the sender's first name.
 * Turned-down photos are deleted straight away; only the reason is kept.
 */
class PhotoSubmissionService
{
    /** Waiting photos one person can have for one place. */
    public const MAX_PENDING_PER_PLACE = 10;

    /** Photos one person can send in a day, across all places. */
    public const MAX_PER_DAY = 30;

    /** Photos from visitors shown on one place. */
    public const MAX_APPROVED_PER_PLACE = 60;

    public function __construct(private MediaService $media, private PhotoQuality $quality) {}

    public function submit(Business $business, UploadedFile $file, ?string $caption, User $user): PhotoSubmission
    {
        if ($business->status !== Business::ACTIVE) {
            throw new FriendlyException(__('This place isn\'t taking photos right now.'), 'PLACE_NOT_ACTIVE');
        }
        $mine = PhotoSubmission::where('user_id', $user->id);
        if ((clone $mine)->where('created_at', '>=', now()->subDay())->count() >= self::MAX_PER_DAY) {
            throw new FriendlyException(__('You\'ve sent a lot of photos today. Please try again tomorrow.'), 'PHOTO_DAILY_LIMIT');
        }
        if ((clone $mine)->where('business_id', $business->id)->where('status', PhotoSubmission::PENDING)->count() >= self::MAX_PENDING_PER_PLACE) {
            throw new FriendlyException(__('You have :count photos for this place waiting to be checked. Please wait until our team has looked at them.', ['count' => self::MAX_PENDING_PER_PLACE]), 'PHOTO_PENDING_LIMIT');
        }

        $known = PhotoSubmission::where('business_id', $business->id)->whereIn('status', [PhotoSubmission::PENDING, PhotoSubmission::APPROVED])
            ->pluck('checks')->map(fn ($c) => $c['dhash'] ?? null)->filter()->all();
        $checks = $this->quality->check($file, $known);
        $caption = Str::limit(trim(strip_tags((string) $caption)), 200, '') ?: null;

        // stored hidden (not attached to the place) until approved; the original, with any location data, is not kept
        $media = $this->media->storeImage($file, 'community_pending', $user, ['alt' => $caption ?: $business->displayName(), 'caption' => $caption]);

        return PhotoSubmission::create([
            'business_id' => $business->id,
            'user_id' => $user->id,
            'media_id' => $media->id,
            'caption' => $caption,
            'status' => PhotoSubmission::PENDING,
            'checks' => $checks,
        ]);
    }

    public function approve(PhotoSubmission $submission, User $staff): void
    {
        $this->ensurePending($submission);
        $business = $submission->business;
        if ($business->communityPhotos()->count() >= self::MAX_APPROVED_PER_PLACE) {
            throw new FriendlyException(__(':name already shows :count photos from visitors. Remove one from the place first.', ['name' => $business->displayName(), 'count' => self::MAX_APPROVED_PER_PLACE]), 'TOO_MANY_PHOTOS');
        }

        DB::transaction(function () use ($submission, $staff, $business) {
            $media = $submission->media;
            if ($media) {
                $meta = $media->meta ?? [];
                $meta['credit'] = $this->creditFor($submission->user);
                $media->forceFill([
                    'collection' => 'community',
                    'mediable_type' => $business->getMorphClass(),
                    'mediable_id' => $business->id,
                    'position' => (int) $business->communityPhotos()->max('position') + 1,
                    'meta' => $meta,
                ])->save();
            }
            $submission->forceFill(['status' => PhotoSubmission::APPROVED, 'reviewed_by' => $staff->id, 'reviewed_at' => now(), 'reject_reason' => null])->save();
            $business->touch(); // refreshes the place page
        });
    }

    public function reject(PhotoSubmission $submission, User $staff, string $reason): void
    {
        $this->ensurePending($submission);
        DB::transaction(function () use ($submission, $staff, $reason) {
            $media = $submission->media;
            $submission->forceFill(['status' => PhotoSubmission::REJECTED, 'reviewed_by' => $staff->id, 'reviewed_at' => now(), 'reject_reason' => Str::limit($reason, 300, ''), 'media_id' => null])->save();
            $media?->delete(); // removes the files too
        });
    }

    /** Takes an approved photo off the place again (e.g. after a complaint). */
    public function withdraw(PhotoSubmission $submission, User $staff, string $reason): void
    {
        if ($submission->status !== PhotoSubmission::APPROVED) {
            throw new FriendlyException(__('Only approved photos can be taken down.'), 'PHOTO_NOT_APPROVED');
        }
        DB::transaction(function () use ($submission, $staff, $reason) {
            $media = $submission->media;
            $submission->forceFill(['status' => PhotoSubmission::REJECTED, 'reviewed_by' => $staff->id, 'reviewed_at' => now(), 'reject_reason' => Str::limit($reason, 300, ''), 'media_id' => null])->save();
            $media?->delete();
            $submission->business?->touch();
        });
    }

    private function ensurePending(PhotoSubmission $submission): void
    {
        if ($submission->status !== PhotoSubmission::PENDING) {
            throw new FriendlyException(__('This photo has already been checked.'), 'PHOTO_ALREADY_REVIEWED');
        }
    }

    /** "Photo: Aisyah" — first name only, so readers aren't exposed. */
    private function creditFor(?User $user): ?string
    {
        $first = $user ? Str::of($user->name)->trim()->explode(' ')->first() : null;

        return $first ?: null;
    }
}
