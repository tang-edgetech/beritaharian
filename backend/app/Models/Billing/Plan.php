<?php

namespace App\Models\Billing;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;
use Spatie\Translatable\HasTranslations;

/**
 * A listing plan. Perks live in `features`:
 *   max_photos (int), badge (bool: "Supporting business" badge), stats (bool: page-view stats),
 *   slot_discount_percent (int: off promotion bookings),
 *   website (bool: a business website at /site/{slug}), site_all_templates (bool: every template, not only starters),
 *   site_sections (int), site_pages (int), featured_tier (int 0-3: place in the labelled Featured strip, 0 = none).
 * Perks never change review order or the normal list order.
 */
class Plan extends Model
{
    use HasTranslations, LogsActivity;

    public const INTERVALS = ['month', 'year'];

    public const FEATURES = [
        'max_photos' => ['label' => 'Photos on the listing', 'type' => 'number', 'default' => 5],
        'badge' => ['label' => '"Supporting business" badge', 'type' => 'boolean', 'default' => false],
        'stats' => ['label' => 'Page views and contact taps', 'type' => 'boolean', 'default' => false],
        'slot_discount_percent' => ['label' => 'Discount on promotion slots (%)', 'type' => 'number', 'default' => 0],
        'website' => ['label' => 'Business website', 'type' => 'boolean', 'default' => false],
        'site_all_templates' => ['label' => 'Every website template', 'type' => 'boolean', 'default' => false],
        'site_sections' => ['label' => 'Website sections', 'type' => 'number', 'default' => 0],
        'site_pages' => ['label' => 'Website pages', 'type' => 'number', 'default' => 1],
        'featured_tier' => ['label' => 'Featured strip tier (0 = none)', 'type' => 'number', 'default' => 0],
    ];

    public array $translatable = ['name', 'description'];

    protected $fillable = ['slug', 'name', 'description', 'price_sen', 'interval', 'features', 'is_active', 'is_default', 'position'];

    protected function casts(): array
    {
        return ['features' => 'array', 'price_sen' => 'integer', 'is_active' => 'boolean', 'is_default' => 'boolean'];
    }

    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    public function subscriptions(): HasMany
    {
        return $this->hasMany(Subscription::class);
    }

    public function scopeOrdered(Builder $query): Builder
    {
        return $query->orderBy('position')->orderBy('id');
    }

    public function feature(string $key): mixed
    {
        return $this->features[$key] ?? self::FEATURES[$key]['default'] ?? null;
    }

    /** Every perk with its default filled in. */
    public function allFeatures(): array
    {
        return collect(self::FEATURES)->mapWithKeys(fn ($f, $key) => [$key => $this->feature($key)])->all();
    }

    public function isFree(): bool
    {
        return $this->price_sen === 0;
    }

    public static function default(): ?self
    {
        return self::where('is_default', true)->first() ?? self::where('price_sen', 0)->ordered()->first();
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()->useLogName('billing')
            ->logOnly(['name', 'price_sen', 'interval', 'features', 'is_active', 'is_default'])->logOnlyDirty()->dontSubmitEmptyLogs()
            ->setDescriptionForEvent(fn (string $event) => "Plan {$event}");
    }
}
