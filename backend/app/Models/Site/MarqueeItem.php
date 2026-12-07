<?php

namespace App\Models\Site;

use App\Models\Directory\Business;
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
 * One line in the running marquee under the site header: a hot deal, a limited offer, an urgent notice or a plain notice.
 * Urgent lines always run first. A tap can open a page, a website, a WhatsApp chat or an e-mail.
 */
class MarqueeItem extends Model
{
    use HasTapAction, HasTranslations, HasUlids, LogsActivity;

    public const KINDS = ['urgent', 'hot_deal', 'limited_offer', 'notice'];

    /** Lines running at once. */
    public const MAX_LIVE = 12;

    public array $translatable = ['text'];

    protected $fillable = ['kind', 'text', 'action_type', 'action_value', 'action_message', 'business_id', 'is_sponsored', 'is_active', 'starts_at', 'ends_at', 'position', 'created_by'];

    protected function casts(): array
    {
        return ['is_sponsored' => 'boolean', 'is_active' => 'boolean', 'starts_at' => 'datetime', 'ends_at' => 'datetime', 'position' => 'integer', 'clicks' => 'integer'];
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

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /** Urgent first, then the order set by staff. */
    public function scopeOrdered(Builder $query): Builder
    {
        return $query->orderByRaw("case kind when 'urgent' then 0 else 1 end")->orderBy('position')->orderByDesc('id');
    }

    protected static function booted(): void
    {
        $refresh = fn () => app(SiteCache::class)->refresh(['marquee']);
        static::saved($refresh);
        static::deleted($refresh);
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()->useLogName('site')
            ->logOnly(['kind', 'text', 'action_type', 'action_value', 'is_active', 'starts_at', 'ends_at'])->logOnlyDirty()->dontSubmitEmptyLogs()
            ->setDescriptionForEvent(fn (string $event) => "Marquee line {$event}");
    }
}
