<?php

namespace App\Models\Site;

use App\Models\Billing\Invoice;
use App\Models\Directory\Business;
use App\Models\User;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * An owner asking for a custom website layout. new → quoted (an invoice is issued) → paid (the invoice
 * was paid; staff build it) → done. Staff can decline at any point before it is paid.
 */
class SiteLayoutRequest extends Model
{
    use HasUlids;

    public const NEW = 'new';

    public const QUOTED = 'quoted';

    public const PAID = 'paid';

    public const DONE = 'done';

    public const DECLINED = 'declined';

    public const STATUSES = [self::NEW, self::QUOTED, self::PAID, self::DONE, self::DECLINED];

    /** Still needs something from staff. */
    public const OPEN = [self::NEW, self::QUOTED, self::PAID];

    protected $fillable = ['business_id', 'user_id', 'message', 'status', 'quote_sen', 'invoice_id', 'staff_note', 'handled_by', 'handled_at'];

    protected $attributes = ['status' => self::NEW];

    protected function casts(): array
    {
        return ['quote_sen' => 'integer', 'handled_at' => 'datetime'];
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
        return $this->belongsTo(Business::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function invoice(): BelongsTo
    {
        return $this->belongsTo(Invoice::class);
    }

    public function handler(): BelongsTo
    {
        return $this->belongsTo(User::class, 'handled_by');
    }
}
