<?php

namespace App\Models\Directory;

use App\Models\Billing\Placement;
use App\Models\Billing\Plan;
use App\Models\Billing\Subscription;
use App\Models\Media;
use App\Models\News\Article;
use App\Models\Site\BusinessSite;
use App\Models\User;
use App\Services\SiteCache;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\Relations\MorphOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;
use Spatie\Translatable\HasTranslations;

/** A business or place in the directory, with one or more branches on the map. */
class Business extends Model
{
    use HasTranslations, HasUlids, LogsActivity, SoftDeletes;

    public const PENDING = 'pending';

    public const ACTIVE = 'active';

    public const SUSPENDED = 'suspended';

    public const STATUSES = [self::PENDING, self::ACTIVE, self::SUSPENDED];

    public const CONTACT_KEYS = ['phone', 'whatsapp', 'email', 'website', 'facebook', 'instagram', 'tiktok'];

    public array $translatable = ['name', 'description'];

    protected $fillable = ['sector_id', 'name', 'slug', 'description', 'ssm_number', 'details', 'contacts', 'status', 'submitted_note', 'created_by'];

    protected function casts(): array
    {
        return [
            'details' => 'array',
            'contacts' => 'array',
            'is_claimed' => 'boolean',
            'rating_avg' => 'float',
            'rating_count' => 'integer',
            'approved_at' => 'datetime',
            'website_checked_at' => 'datetime',
        ];
    }

    /** Which button leads the place page when the business has both its own website and a landing page here. */
    public const PROFILE_BUTTONS = ['official', 'landing'];

    /** The business's own website, once staff have checked the link; null until then. */
    public function officialWebsite(): ?string
    {
        $url = $this->contacts['website'] ?? null;

        return $url && $this->website_checked_at ? $url : null;
    }

    /** none | waiting (an owner's new link waits for staff) | checked */
    public function websiteStatus(): string
    {
        if (empty($this->contacts['website'])) {
            return 'none';
        }

        return $this->website_checked_at ? 'checked' : 'waiting';
    }

    public function uniqueIds(): array
    {
        return ['ulid'];
    }

    public function getRouteKeyName(): string
    {
        return 'ulid';
    }

    public function sector(): BelongsTo
    {
        return $this->belongsTo(Sector::class);
    }

    public function locations(): HasMany
    {
        return $this->hasMany(BusinessLocation::class)->orderByDesc('is_primary')->orderBy('position')->orderBy('id');
    }

    public function members(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'business_members')->withPivot('role')->withTimestamps();
    }

    public function claims(): HasMany
    {
        return $this->hasMany(BusinessClaim::class);
    }

    /** Photos readers sent and staff approved ("Photos from visitors"). */
    public function communityPhotos(): MorphMany
    {
        return $this->morphMany(Media::class, 'mediable')->where('collection', 'community')->orderBy('position');
    }

    /** Stories that feature this business (openings, anniversaries, promotions). */
    public function articles(): BelongsToMany
    {
        return $this->belongsToMany(Article::class)->withTimestamps();
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by')->withTrashed();
    }

    public function logo(): MorphOne
    {
        return $this->morphOne(Media::class, 'mediable')->where('collection', 'logo');
    }

    public function photos(): MorphMany
    {
        return $this->morphMany(Media::class, 'mediable')->where('collection', 'gallery')->orderBy('position');
    }

    /** Its website at /site/{slug}, if the owner has started one. */
    public function site(): HasOne
    {
        return $this->hasOne(BusinessSite::class);
    }

    public function subscriptions(): HasMany
    {
        return $this->hasMany(Subscription::class)->latest('id');
    }

    public function placements(): HasMany
    {
        return $this->hasMany(Placement::class)->latest('id');
    }

    /** The paid plan whose perks are on now, if any. */
    public function liveSubscription(): ?Subscription
    {
        return $this->subscriptions()->live()->with('plan')->first();
    }

    /** The plan whose perks apply: the live paid plan, or the free plan. */
    public function currentPlan(): ?Plan
    {
        return $this->liveSubscription()?->plan ?? Plan::default();
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('status', self::ACTIVE);
    }

    public function isManagedBy(?User $user): bool
    {
        return $user !== null && $this->members()->whereKey($user->id)->exists();
    }

    public function displayName(): string
    {
        return (string) $this->getTranslation('name', 'en');
    }

    protected static function booted(): void
    {
        $refresh = fn (Business $b) => app(SiteCache::class)->refresh(['places', "place-{$b->slug}"]);
        static::saved($refresh);
        static::deleted($refresh);
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()->useLogName('directory')
            ->logOnly(['name', 'slug', 'status', 'sector_id', 'description', 'details', 'contacts', 'is_claimed', 'moderation_note'])
            ->logOnlyDirty()->dontSubmitEmptyLogs()
            ->setDescriptionForEvent(fn (string $event) => "Place {$event}");
    }
}
