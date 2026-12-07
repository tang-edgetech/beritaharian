<?php

namespace App\Models\Site;

use App\Models\Media;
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
 * A picture banner in the home page slider. A tap opens a page here or on another site, starts a WhatsApp chat,
 * or writes an e-mail. Banners for a partner or advertiser are labelled "Sponsored".
 */
class Banner extends Model
{
    use HasTranslations, HasUlids, LogsActivity;

    public const ACTIONS = ['link', 'new_tab', 'whatsapp', 'email', 'none'];

    /** Banners shown in the slider at once. */
    public const MAX_LIVE = 8;

    public array $translatable = ['title', 'subtitle', 'button_label'];

    protected $fillable = ['title', 'subtitle', 'button_label', 'image_id', 'action_type', 'action_value', 'action_message', 'is_sponsored', 'is_active', 'starts_at', 'ends_at', 'position', 'created_by'];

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

    public function image(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'image_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /** Switched on and inside its dates. */
    public function scopeLive(Builder $query): Builder
    {
        return $query->where('is_active', true)
            ->where(fn (Builder $q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', now()))
            ->where(fn (Builder $q) => $q->whereNull('ends_at')->orWhere('ends_at', '>', now()));
    }

    public function scopeOrdered(Builder $query): Builder
    {
        return $query->orderBy('position')->orderByDesc('id');
    }

    /** live | scheduled | ended | off — for the admin list. */
    public function state(): string
    {
        return match (true) {
            ! $this->is_active => 'off',
            $this->ends_at && $this->ends_at->isPast() => 'ended',
            $this->starts_at && $this->starts_at->isFuture() => 'scheduled',
            default => 'live',
        };
    }

    /** Where a tap goes, worked out here so every front end agrees. Null when the banner is only a picture. */
    public function href(): ?string
    {
        $value = trim((string) $this->action_value);
        if ($value === '' || $this->action_type === 'none') {
            return null;
        }

        return match ($this->action_type) {
            'whatsapp' => 'https://wa.me/'.self::whatsappNumber($value).($this->action_message ? '?text='.rawurlencode($this->action_message) : ''),
            'email' => 'mailto:'.$value.($this->action_message ? '?subject='.rawurlencode($this->action_message) : ''),
            default => $value,
        };
    }

    /** "012-345 6789" or "+60 12…" → "60123456789", as wa.me wants. */
    public static function whatsappNumber(string $phone): string
    {
        $digits = preg_replace('/\D+/', '', $phone) ?? '';

        return str_starts_with($digits, '0') ? '6'.$digits : $digits;
    }

    protected static function booted(): void
    {
        $refresh = fn () => app(SiteCache::class)->refresh(['banners']);
        static::saved($refresh);
        static::deleted($refresh);
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()->useLogName('site')
            ->logOnly(['title', 'action_type', 'action_value', 'is_active', 'is_sponsored', 'starts_at', 'ends_at'])->logOnlyDirty()->dontSubmitEmptyLogs()
            ->setDescriptionForEvent(fn (string $event) => "Banner {$event}");
    }
}
