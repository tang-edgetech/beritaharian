<?php

namespace App\Models\Site;

use App\Models\Directory\Business;
use App\Models\Media;
use App\Models\Site\Concerns\HasTapAction;
use App\Models\User;
use App\Services\SiteCache;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;
use Spatie\Translatable\HasTranslations;

/**
 * A picture banner on the home page. Its level sets where it shows, highest first:
 *   premium   the full-width slider at the top
 *   standard  the card strip under the top stories
 *   basic     the "Promotions" tiles further down
 * A tap opens a page here or on another site, starts a WhatsApp chat, or writes an e-mail.
 * Banners for a partner or advertiser are labelled "Sponsored"; business_id names the advertiser, ready for paid levels.
 *
 * A banner with a section (a news section slug, e.g. "events") is instead pinned to the top of that section's page
 * for its dates: a promoted event or offer. Taps and views are counted so staff can see how it does.
 */
class Banner extends Model
{
    use HasTapAction, HasTranslations, HasUlids, LogsActivity;

    public const LEVELS = ['premium', 'standard', 'basic'];

    /** How many of each level show at once, and the smallest picture each needs (width, height). */
    public const LEVEL_RULES = [
        'premium' => ['max' => 8, 'min' => [1200, 400], 'hint' => '1920 × 640'],
        'standard' => ['max' => 6, 'min' => [800, 450], 'hint' => '1200 × 675'],
        'basic' => ['max' => 8, 'min' => [600, 450], 'hint' => '800 × 600'],
    ];

    /** Pinned promotions shown at once on a section page, and the smallest picture they need. */
    public const SECTION_MAX = 3;

    public const SECTION_MIN = [800, 450];

    /** Kept for older callers: premium slider size. */
    public const MAX_LIVE = 8;

    public array $translatable = ['title', 'subtitle', 'button_label'];

    protected $fillable = ['level', 'section', 'business_id', 'title', 'subtitle', 'button_label', 'image_id', 'action_type', 'action_value', 'action_message', 'is_sponsored', 'is_active', 'starts_at', 'ends_at', 'position', 'created_by'];

    protected function casts(): array
    {
        return ['is_sponsored' => 'boolean', 'is_active' => 'boolean', 'starts_at' => 'datetime', 'ends_at' => 'datetime', 'position' => 'integer', 'clicks' => 'integer', 'views' => 'integer'];
    }

    public function uniqueIds(): array
    {
        return ['ulid'];
    }

    public function getRouteKeyName(): string
    {
        return 'ulid';
    }

    public function image(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'image_id');
    }

    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class)->withTrashed();
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /** Home page banners (not pinned to a section). */
    public function scopeForHome(Builder $query): Builder
    {
        return $query->whereNull('section');
    }

    /** Promotions pinned to one news section. */
    public function scopeForSection(Builder $query, string $section): Builder
    {
        return $query->where('section', $section);
    }

    /** Premium first, then standard, then basic; inside a level, the order set by staff. */
    public function scopeOrdered(Builder $query): Builder
    {
        return $query->orderByRaw("case level when 'premium' then 1 when 'standard' then 2 else 3 end")->orderBy('position')->orderByDesc('id');
    }

    protected static function booted(): void
    {
        $refresh = fn () => app(SiteCache::class)->refresh(['banners']);
        static::saved($refresh);
        static::deleted($refresh);
    }

    /** The shape every reader gets (home page, news sections, business websites). */
    public function toPublic(string $locale): array
    {
        return [
            'id' => $this->ulid,
            'level' => $this->level,
            'section' => $this->section,
            'title' => $this->getTranslation('title', $locale),
            'subtitle' => $this->getTranslation('subtitle', $locale) ?: null,
            'button_label' => $this->getTranslation('button_label', $locale) ?: null,
            'image' => $this->image?->toPublic(),
            'action' => $this->action_type,
            'href' => $this->href(),
            'is_sponsored' => $this->is_sponsored,
            'starts_at' => $this->starts_at?->toIso8601String(),
            // so the site can drop the banner from its cache when it ends, and show "until …"
            'ends_at' => $this->ends_at?->toIso8601String(),
        ];
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()->useLogName('site')
            ->logOnly(['level', 'section', 'title', 'action_type', 'action_value', 'is_active', 'is_sponsored', 'starts_at', 'ends_at'])->logOnlyDirty()->dontSubmitEmptyLogs()
            ->setDescriptionForEvent(fn (string $event) => "Banner {$event}");
    }
}
