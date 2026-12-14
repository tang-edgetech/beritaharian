<?php

namespace App\Models\Partners;

use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One call to a partner's webhook: what we sent and what came back. */
class WebhookDelivery extends Model
{
    use HasUlids;

    public const PENDING = 'pending';

    public const DELIVERED = 'delivered';

    public const FAILED = 'failed';

    protected $fillable = ['partner_webhook_id', 'event', 'payload', 'status'];

    protected function casts(): array
    {
        return ['payload' => 'array', 'delivered_at' => 'datetime'];
    }

    public function uniqueIds(): array
    {
        return ['ulid'];
    }

    public function getRouteKeyName(): string
    {
        return 'ulid';
    }

    public function webhook(): BelongsTo
    {
        return $this->belongsTo(PartnerWebhook::class, 'partner_webhook_id');
    }
}
