<?php

namespace App\Models\Site;

use App\Models\Directory\Business;
use App\Models\User;
use App\Services\SiteCache;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;

/**
 * A business's website at /site/{business slug}.
 *   draft     — what the owner (or staff) is editing: { sections }
 *   pending   — the copy sent for review: { template, color, sections }
 *   published — what the public sees: { template, color, sections }
 * It is online only while it is live, the listing is active and the business's plan includes a website
 * (a lapsed plan keeps it up through the billing grace period, then it goes offline until the owner pays).
 */
class BusinessSite extends Model
{
    use HasUlids, LogsActivity;

    public const DRAFT = 'draft';

    public const LIVE = 'live';

    public const SUSPENDED = 'suspended';

    public const STATUSES = [self::DRAFT, self::LIVE, self::SUSPENDED];

    public const REVIEW_NONE = 'none';

    public const REVIEW_PENDING = 'pending';

    public const REVIEW_REJECTED = 'rejected';

    public const REVIEWS = [self::REVIEW_NONE, self::REVIEW_PENDING, self::REVIEW_REJECTED];

    protected $fillable = ['business_id', 'site_template_id', 'color', 'draft', 'pending', 'published', 'status', 'review', 'review_note', 'is_custom', 'submitted_at', 'submitted_by', 'reviewed_at', 'reviewed_by', 'published_at'];

    protected $attributes = ['status' => self::DRAFT, 'review' => self::REVIEW_NONE];

    protected function casts(): array
    {
        return [
            'draft' => 'array', 'pending' => 'array', 'published' => 'array', 'is_custom' => 'boolean',
            'submitted_at' => 'datetime', 'reviewed_at' => 'datetime', 'published_at' => 'datetime', 'views' => 'integer',
        ];
    }

    public function uniqueIds(): array
    {
        return ['ulid'];
    }

    public function getRouteKeyName(): string
    {
        return 'ulid';
    }

    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class)->withTrashed();
    }

    public function template(): BelongsTo
    {
        return $this->belongsTo(SiteTemplate::class, 'site_template_id');
    }

    public function submitter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'submitted_by');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    /** Sites the public could see if the plan allows it. */
    public function scopePublished(Builder $query): Builder
    {
        return $query->where('status', self::LIVE)->whereNotNull('published');
    }

    /** Whether the public can open it right now. */
    public function isOnline(): bool
    {
        $business = $this->business;

        return $this->status === self::LIVE
            && $this->published !== null
            && $business !== null && ! $business->trashed() && $business->status === Business::ACTIVE
            && (bool) $business->currentPlan()?->feature('website');
    }

    /** Short state for lists: draft, in_review, live, live_update_pending, rejected, suspended, offline (plan lapsed). */
    public function state(): string
    {
        return match (true) {
            $this->status === self::SUSPENDED => 'suspended',
            $this->status === self::LIVE && ! $this->isOnline() => 'offline',
            $this->status === self::LIVE && $this->review === self::REVIEW_PENDING => 'live_update_pending',
            $this->status === self::LIVE => 'live',
            $this->review === self::REVIEW_PENDING => 'in_review',
            $this->review === self::REVIEW_REJECTED => 'rejected',
            default => 'draft',
        };
    }

    protected static function booted(): void
    {
        // only the published copy reaches the public site
        $refresh = fn (BusinessSite $site) => app(SiteCache::class)->refresh(array_filter(['sites', ($slug = $site->business?->slug) ? "site-{$slug}" : null, $slug ? "place-{$slug}" : null]));
        static::saved(function (BusinessSite $site) use ($refresh) {
            if ($site->wasChanged(['published', 'status']) || ($site->wasRecentlyCreated && $site->published)) {
                $refresh($site);
            }
        });
        static::deleted($refresh);
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()->useLogName('site')
            ->logOnly(['site_template_id', 'color', 'status', 'review', 'review_note', 'is_custom', 'published_at'])->logOnlyDirty()->dontSubmitEmptyLogs()
            ->setDescriptionForEvent(fn (string $event) => "Business website {$event}");
    }
}
