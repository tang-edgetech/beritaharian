<?php

namespace App\Models\Billing;

use App\Models\User;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One "Pay online" attempt; see the payment_checkouts migration. */
class PaymentCheckout extends Model
{
    use HasUlids;

    public const OPEN = 'open';

    public const PAID = 'paid';

    public const FAILED = 'failed';

    public const CANCELLED = 'cancelled';

    /** money arrived but could not be applied to the invoice automatically (for example it was voided meanwhile) */
    public const REVIEW = 'review';

    /** nothing arrived within three days of opening the checkout */
    public const EXPIRED = 'expired';

    /** a REVIEW checkout that staff settled (applied to another invoice, refunded, or handled another way) */
    public const RESOLVED = 'resolved';

    public const STATUS_LABELS = [
        self::OPEN => 'Waiting for Payer',
        self::PAID => 'Paid',
        self::FAILED => 'Not Paid',
        self::CANCELLED => 'Cancelled',
        self::EXPIRED => 'Expired',
        self::REVIEW => 'Needs Review',
        self::RESOLVED => 'Resolved',
    ];

    public const RESOLUTIONS = ['applied' => 'Applied to another invoice', 'refunded' => 'Refunded to the payer', 'other' => 'Handled another way'];

    /** a gateway can still turn these into money, so "Check Again" is offered */
    public const CHECKABLE = [self::OPEN, self::FAILED, self::EXPIRED, self::CANCELLED];

    protected $fillable = ['invoice_id', 'user_id', 'driver', 'method', 'option_code', 'amount_sen', 'paid_sen', 'status', 'gateway_ref', 'gateway_txn', 'return_path', 'payment_id', 'paid_at', 'checked_at', 'note', 'resolution', 'resolved_by', 'resolved_at'];

    protected function casts(): array
    {
        return ['amount_sen' => 'integer', 'paid_sen' => 'integer', 'paid_at' => 'datetime', 'checked_at' => 'datetime', 'resolved_at' => 'datetime'];
    }

    public function resolver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'resolved_by');
    }

    public function canRecheck(): bool
    {
        return $this->gateway_ref !== null && in_array($this->status, self::CHECKABLE, true);
    }

    public function uniqueIds(): array
    {
        return ['ulid'];
    }

    public function getRouteKeyName(): string
    {
        return 'ulid';
    }

    public function invoice(): BelongsTo
    {
        return $this->belongsTo(Invoice::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function payment(): BelongsTo
    {
        return $this->belongsTo(Payment::class);
    }
}
