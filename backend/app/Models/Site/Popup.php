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
use Illuminate\Validation\Rule;
use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;
use Spatie\Translatable\HasTranslations;

/**
 * A landing popup: a picture advert (or a short message) that opens over the website.
 * Only one popup opens on a page: the highest priority one whose rules fit the page, the reader and their device.
 *
 * `settings` (always complete, see DEFAULTS) sets:
 *   look        layout, size, position, colours, corners, backdrop, close button
 *   transition  how it comes in and goes out, and how fast
 *   trigger     when it opens (straight away, after a delay, on scroll, when leaving, after some pages, when idle)
 *   targeting   which pages, devices, readers (signed in or not) and languages
 *   closing     backdrop click, Esc, delay before the close button shows, auto close, close after a tap
 *   frequency   every page, once per visit, again after a set time, or only once, kept in browser storage or a cookie
 */
class Popup extends Model
{
    use HasTapAction, HasTranslations, HasUlids, LogsActivity;

    public const LAYOUTS = ['image', 'image_top', 'image_left', 'text'];

    public const SIZES = ['sm', 'md', 'lg', 'full'];

    public const POSITIONS = ['center', 'top', 'bottom', 'bottom_left', 'bottom_right'];

    public const CLOSE_STYLES = ['inside', 'outside', 'pill'];

    public const TRANSITIONS = ['none', 'fade', 'fade_up', 'fade_down', 'fade_left', 'fade_right', 'pop', 'popout', 'flip', 'bounce', 'blur'];

    public const TRIGGERS = ['load', 'delay', 'scroll', 'exit', 'pageviews', 'idle'];

    /** Parts of the site a popup can be limited to. Matched against the page address by the site. */
    public const PAGES = ['home', 'news', 'business', 'places', 'map', 'alerts', 'events', 'search', 'account'];

    public const DEVICES = ['all', 'mobile', 'desktop'];

    public const AUDIENCES = ['all', 'signed_out', 'signed_in'];

    public const FREQUENCIES = ['always', 'session', 'period', 'once'];

    public const STORAGES = ['local', 'cookie'];

    public const PERIOD_UNITS = ['minutes', 'hours', 'days'];

    /** The smallest picture a popup accepts (width, height). */
    public const IMAGE_MIN = [400, 300];

    public const DEFAULTS = [
        'layout' => 'image_top',
        'size' => 'md',
        'position' => 'center',
        'radius' => 16,
        'background' => '#ffffff',
        'text_color' => '#2b1d14',
        'button_color' => '#1f7a4d',
        'button_text_color' => '#ffffff',
        'overlay' => 60,
        'overlay_blur' => false,
        'close_style' => 'inside',
        'transition' => 'fade_up',
        'duration' => 350,
        'trigger' => 'delay',
        'delay_seconds' => 3,
        'scroll_percent' => 40,
        'pageviews' => 2,
        'idle_seconds' => 20,
        'pages' => 'all', // all | choose
        'sections' => [],
        'include_paths' => [],
        'exclude_paths' => [],
        'devices' => 'all',
        'audience' => 'all',
        'languages' => [],
        'close_on_backdrop' => true,
        'close_on_esc' => true,
        'close_delay' => 0,
        'auto_close' => 0,
        'close_after_click' => true,
        'frequency' => 'period',
        'storage' => 'local',
        'period_value' => 1,
        'period_unit' => 'days',
        'max_shows' => 0,
        'dont_show_again' => false,
    ];

    public array $translatable = ['title', 'body', 'button_label'];

    protected $fillable = ['name', 'title', 'body', 'button_label', 'image_id', 'action_type', 'action_value', 'action_message', 'business_id', 'is_sponsored', 'is_active', 'starts_at', 'ends_at', 'priority', 'settings', 'created_by'];

    protected function casts(): array
    {
        return ['is_sponsored' => 'boolean', 'is_active' => 'boolean', 'starts_at' => 'datetime', 'ends_at' => 'datetime', 'priority' => 'integer', 'settings' => 'array', 'views' => 'integer', 'clicks' => 'integer', 'closes' => 'integer'];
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

    /** Highest priority first, then the newest. */
    public function scopeOrdered(Builder $query): Builder
    {
        return $query->orderByDesc('priority')->orderByDesc('id');
    }

    /** The full settings, defaults filled in, so every front end can rely on each key. */
    public function options(): array
    {
        return self::normalise($this->settings ?? []);
    }

    /** Keeps only known keys with sensible values; anything missing or odd falls back to the default. */
    public static function normalise(array $given): array
    {
        $out = [];
        foreach (self::DEFAULTS as $key => $default) {
            $value = $given[$key] ?? $default;
            $out[$key] = match (true) {
                is_bool($default) => filter_var($value, FILTER_VALIDATE_BOOLEAN),
                is_int($default) => (int) $value,
                is_array($default) => array_values(array_filter(array_map(fn ($v) => is_scalar($v) ? trim((string) $v) : '', is_array($value) ? $value : []), fn ($v) => $v !== '')),
                default => (string) $value,
            };
        }

        return $out;
    }

    /** Validation rules for `settings.*`. */
    public static function settingsRules(): array
    {
        $colour = ['sometimes', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'];
        $path = ['string', 'max:200', 'regex:#^/[^\s]*$#'];

        return [
            'settings' => ['sometimes', 'array'],
            'settings.layout' => ['sometimes', Rule::in(self::LAYOUTS)],
            'settings.size' => ['sometimes', Rule::in(self::SIZES)],
            'settings.position' => ['sometimes', Rule::in(self::POSITIONS)],
            'settings.radius' => ['sometimes', 'integer', 'between:0,40'],
            'settings.background' => $colour,
            'settings.text_color' => $colour,
            'settings.button_color' => $colour,
            'settings.button_text_color' => $colour,
            'settings.overlay' => ['sometimes', 'integer', 'between:0,90'],
            'settings.overlay_blur' => ['sometimes', 'boolean'],
            'settings.close_style' => ['sometimes', Rule::in(self::CLOSE_STYLES)],
            'settings.transition' => ['sometimes', Rule::in(self::TRANSITIONS)],
            'settings.duration' => ['sometimes', 'integer', 'between:100,2000'],
            'settings.trigger' => ['sometimes', Rule::in(self::TRIGGERS)],
            'settings.delay_seconds' => ['sometimes', 'integer', 'between:0,300'],
            'settings.scroll_percent' => ['sometimes', 'integer', 'between:5,100'],
            'settings.pageviews' => ['sometimes', 'integer', 'between:1,50'],
            'settings.idle_seconds' => ['sometimes', 'integer', 'between:5,600'],
            'settings.pages' => ['sometimes', Rule::in(['all', 'choose'])],
            'settings.sections' => ['sometimes', 'array', 'max:20'],
            'settings.sections.*' => [Rule::in(self::PAGES)],
            'settings.include_paths' => ['sometimes', 'array', 'max:30'],
            'settings.include_paths.*' => $path,
            'settings.exclude_paths' => ['sometimes', 'array', 'max:30'],
            'settings.exclude_paths.*' => $path,
            'settings.devices' => ['sometimes', Rule::in(self::DEVICES)],
            'settings.audience' => ['sometimes', Rule::in(self::AUDIENCES)],
            'settings.languages' => ['sometimes', 'array', 'max:5'],
            'settings.languages.*' => [Rule::in(['en', 'ms', 'zh'])],
            'settings.close_on_backdrop' => ['sometimes', 'boolean'],
            'settings.close_on_esc' => ['sometimes', 'boolean'],
            'settings.close_delay' => ['sometimes', 'integer', 'between:0,30'],
            'settings.auto_close' => ['sometimes', 'integer', 'between:0,600'],
            'settings.close_after_click' => ['sometimes', 'boolean'],
            'settings.frequency' => ['sometimes', Rule::in(self::FREQUENCIES)],
            'settings.storage' => ['sometimes', Rule::in(self::STORAGES)],
            'settings.period_value' => ['sometimes', 'integer', 'between:1,365'],
            'settings.period_unit' => ['sometimes', Rule::in(self::PERIOD_UNITS)],
            'settings.max_shows' => ['sometimes', 'integer', 'between:0,100'],
            'settings.dont_show_again' => ['sometimes', 'boolean'],
        ];
    }

    public const SETTINGS_MESSAGES = [
        'settings.*.regex' => 'Use a colour like #1f7a4d.',
        'settings.include_paths.*.regex' => 'Page addresses start with a slash, e.g. /news/events or /business/*.',
        'settings.exclude_paths.*.regex' => 'Page addresses start with a slash, e.g. /account or /news/*.',
        'settings.*.between' => 'That number is out of range.',
    ];

    protected static function booted(): void
    {
        $refresh = fn () => app(SiteCache::class)->refresh(['popups']);
        static::saved($refresh);
        static::deleted($refresh);
    }

    /** The shape the website gets. */
    public function toPublic(string $locale): array
    {
        return [
            'id' => $this->ulid,
            'title' => $this->getTranslation('title', $locale) ?: null,
            'body' => $this->getTranslation('body', $locale) ?: null,
            'button_label' => $this->getTranslation('button_label', $locale) ?: null,
            'image' => $this->image?->toPublic(),
            'action' => $this->action_type,
            'href' => $this->href(),
            'is_sponsored' => $this->is_sponsored,
            'priority' => $this->priority,
            // changing the popup's look or rules does not reset who has seen it; a new popup does
            'settings' => $this->options(),
            'ends_at' => $this->ends_at?->toIso8601String(),
        ];
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()->useLogName('site')
            ->logOnly(['name', 'title', 'action_type', 'action_value', 'is_active', 'is_sponsored', 'starts_at', 'ends_at', 'priority', 'settings'])->logOnlyDirty()->dontSubmitEmptyLogs()
            ->setDescriptionForEvent(fn (string $event) => "Popup {$event}");
    }
}
