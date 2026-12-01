<?php

namespace App\Models\Billing;

use App\Models\Directory\Business;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;

/**
 * A business on a paid plan.
 *   pending   ordered, invoice waiting for payment
 *   active    paid for the current period
 *   past_due  the period ended and the renewal invoice isn't paid yet (perks kept for the grace days)
 *   cancelled stopped by the owner or staff; perks end
 *   expired   not renewed; the listing is back on the free plan
 */
class Subscription extends Model
{
    use HasUlids, LogsActivity;

    public const PENDING = 'pending';

    public const ACTIVE = 'active';

    public const PAST_DUE = 'past_due';

    public const CANCELLED = 'cancelled';

    public const EXPIRED = 'expired';

    public const STATUSES = [self::PENDING, self::ACTIVE, self::PAST_DUE, self::CANCELLED, self::EXPIRED];

    /** Perks are on. */
    public const LIVE = [self::ACTIVE, self::PAST_DUE];

    protected $fillable = ['business_id', 'plan_id', 'status', 'price_sen', 'interval', 'current_period_start', 'current_period_end', 'cancel_at_period_end', 'invoice_id', 'activated_at', 'cancelled_at', 'ordered_by'];

    protected function casts(): array
    {
        return [
            'price_sen' => 'integer',
            'current_period_start' => 'date',
            'current_period_end' => 'date',
            'cancel_at_period_end' => 'boolean',
            'activated_at' => 'datetime',
            'cancelled_at' => 'datetime',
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

    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class)->withTrashed();
    }

    public function plan(): BelongsTo
    {
        return $this->belongsTo(Plan::class);
    }

    public function invoice(): BelongsTo
    {
        return $this->belongsTo(Invoice::class);
    }

    public function orderer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'ordered_by')->withTrashed();
    }

    /** Every invoice line that billed this subscription (first order and renewals). */
    public function invoiceLines(): MorphMany
    {
        return $this->morphMany(InvoiceLine::class, 'billable');
    }

    public function scopeLive(Builder $query): Builder
    {
        return $query->whereIn('status', self::LIVE);
    }

    public function isLive(): bool
    {
        return in_array($this->status, self::LIVE, true);
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()->useLogName('billing')
            ->logOnly(['status', 'plan_id', 'current_period_end', 'cancel_at_period_end'])->logOnlyDirty()->dontSubmitEmptyLogs()
            ->setDescriptionForEvent(fn (string $event) => "Subscription {$event}");
    }
}
