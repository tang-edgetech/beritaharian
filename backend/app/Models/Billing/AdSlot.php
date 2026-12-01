<?php

namespace App\Models\Billing;

use App\Services\SiteCache;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;
use Spatie\Translatable\HasTranslations;

/** A place on the site where a paid promotion can show, always labelled "Sponsored". */
class AdSlot extends Model
{
    use HasTranslations, LogsActivity;

    public const KINDS = ['card', 'shoutout'];

    public const SCOPES = ['none', 'sector', 'area'];

    public array $translatable = ['name', 'description'];

    protected $fillable = ['slug', 'name', 'description', 'kind', 'scope', 'price_per_day_sen', 'capacity', 'min_days', 'max_days', 'is_active', 'position'];

    protected function casts(): array
    {
        return ['price_per_day_sen' => 'integer', 'capacity' => 'integer', 'min_days' => 'integer', 'max_days' => 'integer', 'is_active' => 'boolean'];
    }

    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    public function placements(): HasMany
    {
        return $this->hasMany(Placement::class);
    }

    public function scopeOrdered(Builder $query): Builder
    {
        return $query->orderBy('position')->orderBy('id');
    }

    protected static function booted(): void
    {
        $refresh = fn () => app(SiteCache::class)->refresh(['sponsored']);
        static::saved($refresh);
        static::deleted($refresh);
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()->useLogName('billing')
            ->logOnly(['name', 'price_per_day_sen', 'capacity', 'min_days', 'max_days', 'is_active'])->logOnlyDirty()->dontSubmitEmptyLogs()
            ->setDescriptionForEvent(fn (string $event) => "Promotion slot {$event}");
    }
}
