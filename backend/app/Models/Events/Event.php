<?php

namespace App\Models\Events;

use App\Models\Area;
use App\Models\Directory\Business;
use App\Models\Media;
use App\Models\News\Article;
use App\Models\User;
use App\Services\SiteCache;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;
use Spatie\Translatable\HasTranslations;

/**
 * Something happening in Melaka, written up like a short blog post.
 * Readers join, buy tickets or find out more where the organiser runs it: their own form or website (`cta_kind` link),
 * or, when the organiser is on Cendol Satay, their business page or a story here.
 *
 * Staff publish straight away. Business owners send theirs in from My Business; it waits (`pending`) until an editor checks it.
 */
class Event extends Model
{
    use HasTranslations, HasUlids, LogsActivity;

    public const DRAFT = 'draft';

    public const PENDING = 'pending';

    public const PUBLISHED = 'published';

    public const REJECTED = 'rejected';

    public const STATUSES = [self::DRAFT, self::PENDING, self::PUBLISHED, self::REJECTED];

    public const KINDS = ['festival', 'market', 'music', 'food', 'sports', 'workshop', 'exhibition', 'community', 'charity', 'business', 'other'];

    public const PRICE_TYPES = ['free', 'paid', 'donation'];

    /** link: the organiser's own form, tickets or site. business: their page here. article: a story here. none: no button. */
    public const CTA_KINDS = ['link', 'business', 'article', 'none'];

    /** The words on the button; the website shows them in the reader's language. */
    public const CTA_LABELS = ['tickets', 'register', 'apply', 'book', 'rsvp', 'info', 'website'];

    public array $translatable = ['title', 'excerpt', 'body'];

    protected $fillable = [
        'slug', 'title', 'excerpt', 'body', 'kind', 'cover_id', 'starts_at', 'ends_at', 'is_all_day', 'schedule_note', 'deadline_at',
        'venue_name', 'address', 'latitude', 'longitude', 'area_id', 'business_id', 'organiser_name', 'price_type', 'price_text',
        'cta_kind', 'cta_label', 'cta_url', 'cta_article_id', 'status', 'is_featured', 'review_note', 'submitted_by', 'reviewed_by', 'published_at',
    ];

    protected function casts(): array
    {
        return [
            'starts_at' => 'datetime', 'ends_at' => 'datetime', 'deadline_at' => 'datetime', 'published_at' => 'datetime',
            'is_all_day' => 'boolean', 'is_featured' => 'boolean', 'latitude' => 'float', 'longitude' => 'float',
            'views' => 'integer', 'cta_clicks' => 'integer',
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

    public function cover(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'cover_id');
    }

    public function area(): BelongsTo
    {
        return $this->belongsTo(Area::class);
    }

    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class);
    }

    public function ctaArticle(): BelongsTo
    {
        return $this->belongsTo(Article::class, 'cta_article_id');
    }

    public function submitter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'submitted_by');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    /** Published and not over yet (an event with no end is over at the end of its start day). */
    public function scopeVisible(Builder $query): Builder
    {
        return $query->where('status', self::PUBLISHED);
    }

    public function scopeUpcoming(Builder $query): Builder
    {
        return $query->where(fn (Builder $q) => $q
            ->where('ends_at', '>=', now())
            ->orWhere(fn (Builder $w) => $w->whereNull('ends_at')->where('starts_at', '>=', now()->startOfDay()))
            ->orWhereNull('starts_at'));
    }

    public function scopePast(Builder $query): Builder
    {
        return $query->where(fn (Builder $q) => $q
            ->where('ends_at', '<', now())
            ->orWhere(fn (Builder $w) => $w->whereNull('ends_at')->where('starts_at', '<', now()->startOfDay())));
    }

    /** Happening at any time between two moments. */
    public function scopeBetween(Builder $query, Carbon $from, Carbon $to): Builder
    {
        return $query->whereNotNull('starts_at')->where('starts_at', '<=', $to)
            ->where(fn (Builder $q) => $q->where('ends_at', '>=', $from)->orWhere(fn (Builder $w) => $w->whereNull('ends_at')->where('starts_at', '>=', $from)));
    }

    /** Over by this hour the next morning still counts as the evening before, so a party until 1 am isn't listed on the next day. */
    private const NIGHT_ENDS_AT = 6;

    /** On a calendar day. The same rule as isOn(). */
    public function scopeOnDay(Builder $query, Carbon $day): Builder
    {
        return $query->where('starts_at', '<=', $day->copy()->endOfDay())
            ->where(fn (Builder $q) => $q->where('starts_at', '>=', $day->copy()->startOfDay())->orWhere('ends_at', '>', $day->copy()->startOfDay()->addHours(self::NIGHT_ENDS_AT)));
    }

    public function isOn(Carbon $day): bool
    {
        $start = $day->copy()->startOfDay();

        return $this->starts_at !== null && $this->starts_at->lte($day->copy()->endOfDay())
            && ($this->starts_at->gte($start) || (bool) $this->ends_at?->gt($start->copy()->addHours(self::NIGHT_ENDS_AT)));
    }

    /** Soonest first; ones with no date go last. */
    public function scopeSoonest(Builder $query): Builder
    {
        return $query->orderByRaw('starts_at is null')->orderBy('starts_at')->orderBy('id');
    }

    public function isOver(): bool
    {
        $end = $this->ends_at ?? $this->starts_at?->copy()->endOfDay();

        return $end !== null && $end->isPast();
    }

    public static function uniqueSlug(string $title, ?int $ignoreId = null): string
    {
        $base = Str::limit(Str::slug($title), 120, '') ?: 'event';
        // these are pages of their own on the website and in the API
        if (in_array($base, ['all', 'front', 'pins'], true)) {
            $base .= '-event';
        }
        $slug = $base;
        $n = 2;
        while (self::where('slug', $slug)->when($ignoreId, fn ($q) => $q->whereKeyNot($ignoreId))->exists()) {
            $slug = "{$base}-{$n}";
            $n++;
        }

        return $slug;
    }

    protected static function booted(): void
    {
        $refresh = fn (Event $e) => app(SiteCache::class)->refresh(array_filter(['events', "event-{$e->slug}", $e->business?->slug ? "place-{$e->business->slug}" : null]));
        static::saved($refresh);
        static::deleted($refresh);
    }

    /** Where the button goes, for the website: { kind, label, url? , business_slug?, article? }. Null when there is no button. */
    public function ctaTarget(): ?array
    {
        $base = ['kind' => $this->cta_kind, 'label' => $this->cta_label];

        return match ($this->cta_kind) {
            'link' => filled($this->cta_url) ? $base + ['url' => $this->cta_url] : null,
            'business' => $this->business ? $base + ['business_slug' => $this->business->slug] : null,
            'article' => $this->ctaArticle && $this->ctaArticle->isLive() ? $base + ['article' => ['slug' => $this->ctaArticle->slug, 'category' => $this->ctaArticle->category?->slug]] : null,
            default => null,
        };
    }

    /** A card in a list. */
    public function toCard(string $locale): array
    {
        return [
            'id' => $this->ulid,
            'slug' => $this->slug,
            'title' => $this->getTranslation('title', $locale),
            'excerpt' => $this->getTranslation('excerpt', $locale) ?: null,
            'kind' => $this->kind,
            'cover' => $this->cover?->toPublic(),
            'starts_at' => $this->starts_at?->toIso8601String(),
            'ends_at' => $this->ends_at?->toIso8601String(),
            'is_all_day' => $this->is_all_day,
            'schedule_note' => $this->schedule_note,
            'deadline_at' => $this->deadline_at?->toIso8601String(),
            'venue_name' => $this->venue_name,
            'area' => $this->area ? ['slug' => $this->area->slug, 'name' => $this->area->getTranslation('name', $locale)] : null,
            'price_type' => $this->price_type,
            'price_text' => $this->price_text,
            'is_featured' => $this->is_featured,
            'organiser' => $this->organiser($locale),
        ];
    }

    /** The whole post. */
    public function toPublic(string $locale): array
    {
        $body = $this->getTranslation('body', $locale);

        return $this->toCard($locale) + [
            'body' => is_array($body) && $body ? $body : null,
            'address' => $this->address,
            'latitude' => $this->latitude,
            'longitude' => $this->longitude,
            'cta' => $this->isOver() ? null : $this->ctaTarget(),
            'is_over' => $this->isOver(),
            'published_at' => $this->published_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }

    private function organiser(string $locale): ?array
    {
        if ($this->business) {
            return [
                'name' => $this->business->displayName(),
                'business_slug' => $this->business->slug,
                'logo' => $this->business->logo?->toPublic(),
                'is_claimed' => (bool) $this->business->is_claimed,
            ];
        }

        return filled($this->organiser_name) ? ['name' => $this->organiser_name, 'business_slug' => null, 'logo' => null, 'is_claimed' => false] : null;
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()->useLogName('events')
            ->logOnly(['title', 'status', 'is_featured', 'starts_at', 'ends_at', 'cta_kind', 'cta_url', 'review_note'])->logOnlyDirty()->dontSubmitEmptyLogs()
            ->setDescriptionForEvent(fn (string $event) => "Event {$event}");
    }
}
