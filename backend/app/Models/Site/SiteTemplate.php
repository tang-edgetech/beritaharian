<?php

namespace App\Models\Site;

use App\Models\Media;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;
use Spatie\Translatable\HasTranslations;

/**
 * A website template: which sections it offers (in their starting order) and its colour presets.
 * Starter templates come with every plan that has a website; the rest need the "Every website template" perk.
 * The look of each template lives in the web app under the same key.
 */
class SiteTemplate extends Model
{
    use HasTranslations, LogsActivity;

    public array $translatable = ['name', 'description'];

    protected $fillable = ['key', 'name', 'description', 'sections', 'colors', 'is_starter', 'is_active', 'preview_id', 'position'];

    protected function casts(): array
    {
        return ['sections' => 'array', 'colors' => 'array', 'is_starter' => 'boolean', 'is_active' => 'boolean', 'position' => 'integer'];
    }

    public function getRouteKeyName(): string
    {
        return 'key';
    }

    public function preview(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'preview_id');
    }

    public function sites(): HasMany
    {
        return $this->hasMany(BusinessSite::class);
    }

    public function scopeOrdered(Builder $query): Builder
    {
        return $query->orderBy('position')->orderBy('id');
    }

    public function defaultColor(): string
    {
        return $this->colors[0] ?? 'pandan';
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()->useLogName('site')
            ->logOnly(['key', 'name', 'sections', 'colors', 'is_starter', 'is_active'])->logOnlyDirty()->dontSubmitEmptyLogs()
            ->setDescriptionForEvent(fn (string $event) => "Website template {$event}");
    }
}
