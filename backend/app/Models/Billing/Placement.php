<?php

namespace App\Models\Billing;

use App\Models\Area;
use App\Models\Directory\Business;
use App\Models\Directory\Sector;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;

/**
 * A booked promotion: one business in one slot for a run of days.
 *   review            staff check the text and dates first
 *   awaiting_payment  approved, invoice issued
 *   scheduled         paid; shows on the site from starts_on to ends_on
 *   rejected          not accepted (reason in review_note)
 *   cancelled         stopped before payment, or by staff
 */
class Placement extends Model
{
    use HasUlids, LogsActivity;

    public const REVIEW = 'review';

    public const AWAITING_PAYMENT = 'awaiting_payment';

    public const SCHEDULED = 'scheduled';

    public const REJECTED = 'rejected';

    public const CANCELLED = 'cancelled';

    public const STATUSES = [self::REVIEW, self::AWAITING_PAYMENT, self::SCHEDULED, self::REJECTED, self::CANCELLED];

    /** These hold a place in the slot's capacity. */
    public const HOLDING = [self::REVIEW, self::AWAITING_PAYMENT, self::SCHEDULED];

    protected $fillable = ['business_id', 'ad_slot_id', 'sector_id', 'area_id', 'headline', 'starts_on', 'ends_on', 'status', 'price_sen', 'discount_sen', 'invoice_id', 'review_note', 'reviewed_by', 'reviewed_at', 'paid_at', 'position', 'ordered_by'];

    protected function casts(): array
    {
        return [
            'starts_on' => 'date',
            'ends_on' => 'date',
            'price_sen' => 'integer',
            'discount_sen' => 'integer',
            'reviewed_at' => 'datetime',
            'paid_at' => 'datetime',
            'impressions' => 'integer',
            'clicks' => 'integer',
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

    public function slot(): BelongsTo
    {
        return $this->belongsTo(AdSlot::class, 'ad_slot_id');
    }

    public function sector(): BelongsTo
    {
        return $this->belongsTo(Sector::class);
    }

    public function area(): BelongsTo
    {
        return $this->belongsTo(Area::class);
    }

    public function invoice(): BelongsTo
    {
        return $this->belongsTo(Invoice::class);
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by')->withTrashed();
    }

    public function orderer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'ordered_by')->withTrashed();
    }

    /** Paid and running today. */
    public function scopeLiveOn(Builder $query, $date): Builder
    {
        return $query->where('status', self::SCHEDULED)->whereDate('starts_on', '<=', $date)->whereDate('ends_on', '>=', $date);
    }

    public function days(): int
    {
        return $this->starts_on->diffInDays($this->ends_on) + 1;
    }

    /** What the owner and staff see: scheduled splits into upcoming, live and ended by date. */
    public function stage(): string
    {
        if ($this->status !== self::SCHEDULED) {
            return $this->status;
        }
        $today = today();

        return match (true) {
            $this->ends_on->lt($today) => 'ended',
            $this->starts_on->gt($today) => 'upcoming',
            default => 'live',
        };
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()->useLogName('billing')
            ->logOnly(['status', 'headline', 'starts_on', 'ends_on', 'review_note', 'position'])->logOnlyDirty()->dontSubmitEmptyLogs()
            ->setDescriptionForEvent(fn (string $event) => "Promotion booking {$event}");
    }
}
