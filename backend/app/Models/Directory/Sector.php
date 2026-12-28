<?php

namespace App\Models\Directory;

use App\Services\SiteCache;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;
use Spatie\Translatable\HasTranslations;

/**
 * A kind of place: Food & drink, Stays, Shops... Each sector lists the extra details its
 * businesses fill in (attribute_schema), e.g. halal and price band for food.
 *
 * attribute_schema: [{key, label, type: boolean|text|number|select|multiselect, options?: string[], unit?: string, filterable?: bool,
 *   translations?: {ms?: {label?, unit?, options?: {value: text}}, zh?: {...}}}] (see DetailSchema)
 */
class Sector extends Model
{
    use HasTranslations, LogsActivity;

    public const COLORS = ['pandan', 'marigold', 'gula', 'satay', 'santan'];

    /** The main category for sights (museums, parks, landmarks). The website lists these under Map, not under Businesses. */
    public const SIGHTS = 'things-to-do';

    /** Sub-categories of Things to do that are businesses rather than sights. */
    public const NOT_SIGHTS = ['gym-sports'];

    public const FIELD_TYPES = ['boolean', 'text', 'number', 'select', 'multiselect'];

    public array $translatable = ['name', 'description'];

    protected $fillable = ['parent_id', 'name', 'description', 'slug', 'icon', 'color', 'attribute_schema', 'is_active', 'position'];

    protected function casts(): array
    {
        return ['attribute_schema' => 'array', 'is_active' => 'boolean'];
    }

    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    public function parent(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_id');
    }

    /** Sub-categories, e.g. Bakery and Cafe under Food & drink. Only one level deep. */
    public function children(): HasMany
    {
        return $this->hasMany(self::class, 'parent_id');
    }

    public function isMain(): bool
    {
        return $this->parent_id === null;
    }

    /** A museum, park or landmark: somewhere to see, rather than a business to call. */
    public function isSight(): bool
    {
        return $this->slug === self::SIGHTS
            || ($this->parent_id !== null && $this->parent?->slug === self::SIGHTS && ! in_array($this->slug, self::NOT_SIGHTS, true));
    }

    /** @return array<int, int> */
    public static function sightIds(): array
    {
        return self::with('parent')->get()->filter(fn (self $s) => $s->isSight())->pluck('id')->values()->all();
    }

    /** This category and its sub-categories, so a main category's page also lists places in its sub-categories. */
    public function selfAndChildIds(): array
    {
        return [$this->id, ...self::where('parent_id', $this->id)->pluck('id')->all()];
    }

    public function businesses(): HasMany
    {
        return $this->hasMany(Business::class);
    }

    public function scopeOrdered(Builder $query): Builder
    {
        return $query->orderBy('position')->orderBy('id');
    }

    /**
     * Detail fields places fill in: a sub-category uses its main category's fields plus its own
     * (its own win when both use the same key).
     *
     * @return array<int, array{key: string, label: string, type: string, options?: array, unit?: string, filterable?: bool}>
     */
    public function fields(): array
    {
        if (! $this->parent_id) {
            return $this->ownFields();
        }
        $own = collect($this->ownFields())->keyBy('key');
        $inherited = collect($this->parent?->ownFields() ?? [])->reject(fn (array $f) => $own->has($f['key']));

        return [...$inherited->values()->all(), ...$own->values()->all()];
    }

    /** Only the fields saved on this category, for its edit form. */
    public function ownFields(): array
    {
        return $this->attribute_schema ?? [];
    }

    protected static function booted(): void
    {
        static::saved(fn () => app(SiteCache::class)->refresh(['places', 'sectors']));
        static::deleted(fn () => app(SiteCache::class)->refresh(['places', 'sectors']));
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()->useLogName('directory')
            ->logOnly(['name', 'slug', 'parent_id', 'is_active', 'attribute_schema'])->logOnlyDirty()->dontSubmitEmptyLogs()
            ->setDescriptionForEvent(fn (string $event) => "Category {$event}");
    }
}
