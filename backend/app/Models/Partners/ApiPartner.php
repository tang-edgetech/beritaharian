<?php

namespace App\Models\Partners;

use App\Models\News\Article;
use App\Models\News\Category;
use App\Models\User;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;
use Symfony\Component\HttpFoundation\IpUtils;

/**
 * Another platform that uses our API: takes our news, alerts and places, and may send us stories.
 * It can only call from the IP addresses staff list here, with a key from its own set of keys.
 */
class ApiPartner extends Model
{
    use HasUlids, LogsActivity;

    public const ACTIVE = 'active';

    public const SUSPENDED = 'suspended';

    /** What a partner may do. */
    public const SCOPES = [
        'news:read' => 'Read our published news, categories and areas',
        'alerts:read' => 'Read our public alerts',
        'places:read' => 'Read our places and business listings',
        'news:write' => 'Send us stories (they wait for an editor)',
    ];

    protected $fillable = ['name', 'slug', 'website', 'contact_name', 'contact_email', 'status', 'allowed_ips', 'scopes', 'credit', 'default_category_id', 'feed_url', 'feed_enabled', 'notes', 'created_by'];

    protected function casts(): array
    {
        return [
            'allowed_ips' => 'array',
            'scopes' => 'array',
            'feed_enabled' => 'boolean',
            'feed_checked_at' => 'datetime',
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

    public function keys(): HasMany
    {
        return $this->hasMany(ApiKey::class);
    }

    public function webhooks(): HasMany
    {
        return $this->hasMany(PartnerWebhook::class);
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(PartnerSubmission::class);
    }

    public function articles(): HasMany
    {
        return $this->hasMany(Article::class);
    }

    public function defaultCategory(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'default_category_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function isActive(): bool
    {
        return $this->status === self::ACTIVE;
    }

    public function can(string $scope): bool
    {
        return in_array($scope, $this->scopes ?? [], true);
    }

    /** True when the address is on the partner's list. An empty list lets nobody in. */
    public function allowsIp(?string $ip): bool
    {
        $list = array_values(array_filter($this->allowed_ips ?? []));

        return $ip !== null && $list !== [] && IpUtils::checkIp($ip, $list);
    }

    /** The name readers see on a story that came from this partner. */
    public function creditName(): string
    {
        return $this->credit ?: $this->name;
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()->useLogName('partners')
            ->logOnly(['name', 'status', 'allowed_ips', 'scopes', 'feed_url', 'feed_enabled'])
            ->logOnlyDirty()->dontSubmitEmptyLogs()
            ->setDescriptionForEvent(fn (string $event) => "Partner {$event}");
    }
}
