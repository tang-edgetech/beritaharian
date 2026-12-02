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

    protected $fillable = ['invoice_id', 'user_id', 'driver', 'method', 'option_code', 'amount_sen', 'status', 'gateway_ref', 'gateway_txn', 'return_path', 'payment_id', 'paid_at', 'note'];

    protected function casts(): array
    {
        return ['amount_sen' => 'integer', 'paid_at' => 'datetime'];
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
