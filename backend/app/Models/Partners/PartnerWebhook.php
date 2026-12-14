<?php

namespace App\Models\Partners;

use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** A partner's URL that we call, signed, when news or alerts change. */
class PartnerWebhook extends Model
{
    use HasUlids;

    /** Events a partner can listen to, and the scope each needs. */
    public const EVENTS = [
        'news.published' => 'news:read',
        'news.updated' => 'news:read',
        'news.removed' => 'news:read',
        'alert.published' => 'alerts:read',
        'alert.updated' => 'alerts:read',
        'alert.resolved' => 'alerts:read',
        'alert.removed' => 'alerts:read',
        'submission.published' => 'news:write',
        'submission.rejected' => 'news:write',
    ];

    /** Switched off after this many failed deliveries in a row. */
    public const MAX_FAILURES = 20;

    protected $fillable = ['api_partner_id', 'url', 'events', 'secret', 'is_active'];

    protected $hidden = ['secret'];

    protected function casts(): array
    {
        return [
            'events' => 'array',
            'secret' => 'encrypted',
            'is_active' => 'boolean',
            'last_success_at' => 'datetime',
            'last_failure_at' => 'datetime',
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

    public function partner(): BelongsTo
    {
        return $this->belongsTo(ApiPartner::class, 'api_partner_id');
    }

    public function deliveries(): HasMany
    {
        return $this->hasMany(WebhookDelivery::class);
    }

    public function listensTo(string $event): bool
    {
        return in_array($event, $this->events ?? [], true);
    }
}
