<?php

namespace App\Http\Resources\Billing;

use App\Http\Resources\Directory\Present;
use App\Models\Billing\AdSlot;
use App\Models\Billing\Customer;
use App\Models\Billing\Invoice;
use App\Models\Billing\Payment;
use App\Models\Billing\Placement;
use App\Models\Billing\Plan;
use App\Models\Billing\Subscription;
use App\Models\Media;
use App\Services\Billing\PaymentDrivers;
use App\Services\Payments\OnlinePayments;
use App\Support\Money;

/** Shapes for plans, promotion slots and bookings, and the invoices business owners see. */
class SalesPresent
{
    public const SUBSCRIPTION_LABELS = [
        Subscription::PENDING => 'Waiting for payment',
        Subscription::ACTIVE => 'Active',
        Subscription::PAST_DUE => 'Renewal unpaid',
        Subscription::CANCELLED => 'Cancelled',
        Subscription::EXPIRED => 'Ended',
    ];

    public const PLACEMENT_LABELS = [
        Placement::REVIEW => 'Being checked',
        Placement::AWAITING_PAYMENT => 'Waiting for payment',
        Placement::SCHEDULED => 'Booked',
        'upcoming' => 'Booked',
        'live' => 'Showing now',
        'ended' => 'Ended',
        Placement::REJECTED => 'Not accepted',
        Placement::CANCELLED => 'Cancelled',
    ];

    public const INVOICE_LABELS = [
        Invoice::ISSUED => 'Waiting for payment',
        Invoice::PARTIALLY_PAID => 'Part paid',
        Invoice::PAID => 'Paid',
        Invoice::CREDITED => 'Credited',
        Invoice::VOID => 'Cancelled',
    ];

    public static function plan(Plan $p, bool $admin = false): array
    {
        $data = [
            'slug' => $p->slug,
            'name' => $p->getTranslation('name', app()->getLocale()),
            'description' => $p->getTranslation('description', app()->getLocale()) ?: null,
            'price_sen' => $p->price_sen,
            'price' => Money::format($p->price_sen),
            // "from RM1 a day": worked out from the plan's own (adjustable) price, never stored
            'price_per_day' => Money::format((int) round($p->price_sen / ($p->interval === 'year' ? 365 : 30))),
            'interval' => $p->interval,
            'is_free' => $p->isFree(),
            'is_default' => $p->is_default,
            'features' => $p->allFeatures(),
        ];
        if ($admin) {
            $data += ['is_active' => $p->is_active, 'position' => $p->position, 'live_count' => $p->live_count ?? null];
        }

        return $data;
    }

    /** @return array<int, array{key: string, label: string, type: string}> */
    public static function featureList(): array
    {
        return collect(Plan::FEATURES)->map(fn ($f, $key) => ['key' => $key, 'label' => __($f['label']), 'type' => $f['type']])->values()->all();
    }

    public static function subscription(Subscription $s, bool $admin = false): array
    {
        $data = [
            'id' => $s->ulid,
            'status' => $s->status,
            'status_label' => __($s->status === Subscription::ACTIVE && $s->cancel_at_period_end ? 'Stops at the end of the period' : (self::SUBSCRIPTION_LABELS[$s->status] ?? $s->status)),
            'plan' => $s->plan ? self::plan($s->plan) : null,
            'price' => Money::format($s->price_sen),
            'interval' => $s->interval,
            'current_period_start' => $s->current_period_start?->toDateString(),
            'current_period_end' => $s->current_period_end?->toDateString(),
            'cancel_at_period_end' => $s->cancel_at_period_end,
            'invoice' => $s->invoice ? self::invoiceRef($s->invoice) : null,
            'activated_at' => $s->activated_at?->toIso8601String(),
            'cancelled_at' => $s->cancelled_at?->toIso8601String(),
            'created_at' => $s->created_at?->toIso8601String(),
        ];
        if ($admin) {
            $data += [
                'business' => $s->business ? ['id' => $s->business->ulid, 'name' => $s->business->displayName(), 'slug' => $s->business->slug, 'sector' => $s->business->sector?->slug] : null,
                'customer' => self::customerRef($s->business_id),
                'ordered_by' => $s->orderer ? ['id' => $s->orderer->id, 'name' => $s->orderer->name] : null,
            ];
        }

        return $data;
    }

    public static function slot(AdSlot $s, bool $admin = false): array
    {
        $data = [
            'slug' => $s->slug,
            'name' => $s->getTranslation('name', app()->getLocale()),
            'description' => $s->getTranslation('description', app()->getLocale()) ?: null,
            'kind' => $s->kind,
            'scope' => $s->scope,
            'price_per_day_sen' => $s->price_per_day_sen,
            'price_per_day' => Money::format($s->price_per_day_sen),
            'capacity' => $s->capacity,
            'min_days' => $s->min_days,
            'max_days' => $s->max_days,
        ];
        if ($admin) {
            $data += ['is_active' => $s->is_active, 'position' => $s->position, 'live_count' => $s->live_count ?? null];
        }

        return $data;
    }

    public static function placement(Placement $p, bool $admin = false): array
    {
        $stage = $p->stage();
        $data = [
            'id' => $p->ulid,
            'status' => $p->status,
            'stage' => $stage,
            'status_label' => __(self::PLACEMENT_LABELS[$stage] ?? $stage),
            'slot' => $p->slot ? ['slug' => $p->slot->slug, 'name' => $p->slot->getTranslation('name', app()->getLocale()), 'kind' => $p->slot->kind, 'scope' => $p->slot->scope] : null,
            'sector' => $p->sector ? ['slug' => $p->sector->slug, 'name' => $p->sector->getTranslation('name', app()->getLocale())] : null,
            'area' => $p->area ? ['slug' => $p->area->slug, 'name' => $p->area->getTranslation('name', app()->getLocale())] : null,
            'headline' => $p->headline,
            'starts_on' => $p->starts_on?->toDateString(),
            'ends_on' => $p->ends_on?->toDateString(),
            'days' => $p->days(),
            'price' => Money::format($p->price_sen - $p->discount_sen),
            'discount' => $p->discount_sen ? Money::format($p->discount_sen) : null,
            'review_note' => in_array($p->status, [Placement::REJECTED, Placement::CANCELLED], true) ? $p->review_note : null,
            'invoice' => $p->invoice ? self::invoiceRef($p->invoice) : null,
            'clicks' => $p->clicks,
            'created_at' => $p->created_at?->toIso8601String(),
        ];
        if ($admin) {
            $data += [
                'business' => $p->business ? ['id' => $p->business->ulid, 'name' => $p->business->displayName(), 'slug' => $p->business->slug, 'sector' => $p->business->sector?->slug] : null,
                'customer' => self::customerRef($p->business_id),
                'place' => $p->business ? self::sponsored($p)['place'] : null,
                'ordered_by' => $p->orderer ? ['id' => $p->orderer->id, 'name' => $p->orderer->name, 'email' => $p->orderer->email] : null,
                'reviewed_by' => $p->reviewer ? ['id' => $p->reviewer->id, 'name' => $p->reviewer->name] : null,
                'reviewed_at' => $p->reviewed_at?->toIso8601String(),
                'internal_note' => $p->review_note,
                'position' => $p->position,
                'paid_at' => $p->paid_at?->toIso8601String(),
            ];
        }

        return $data;
    }

    /** A booking as it shows on the public site, always labelled "Sponsored". */
    public static function sponsored(Placement $p): array
    {
        $b = $p->business;
        $primary = $b->locations->sortByDesc('is_primary')->first();
        $cover = $b->photos->first() ?? $b->logo;

        return [
            'id' => $p->ulid,
            'kind' => $p->slot?->kind,
            'headline' => $p->headline,
            'place' => [
                'slug' => $b->slug,
                'name' => $b->displayName(),
                'sector' => Present::sectorRef($b->sector),
                'area' => $primary?->area ? ['slug' => $primary->area->slug, 'name' => $primary->area->getTranslation('name', app()->getLocale())] : null,
                'rating_avg' => $b->rating_avg,
                'rating_count' => $b->rating_count,
                'cover' => $cover instanceof Media ? $cover->toPublic() : null,
            ],
        ];
    }

    private static function customerRef(int $businessId): ?array
    {
        $c = Customer::where('business_id', $businessId)->first(['ulid', 'name']);

        return $c ? ['id' => $c->ulid, 'name' => $c->name] : null;
    }

    public static function invoiceRef(Invoice $i): array
    {
        return [
            'id' => $i->ulid,
            'number' => $i->number,
            'status' => $i->status,
            'status_label' => __(self::INVOICE_LABELS[$i->status] ?? $i->status),
            'total' => Money::format($i->total_sen),
            'balance' => Money::format(max(0, $i->balanceSen())),
            'due_date' => $i->due_date?->toDateString(),
            'is_overdue' => $i->isOverdue(),
        ];
    }

    /** The invoice as a business owner sees it, with how to pay. */
    public static function ownerInvoice(Invoice $i, bool $full = false): array
    {
        $data = self::invoiceRef($i) + [
            'issue_date' => $i->issue_date?->toDateString(),
            'total_sen' => $i->total_sen,
            'balance_sen' => max(0, $i->balanceSen()),
            'reference' => $i->reference,
        ];
        if ($full) {
            $data += [
                'lines' => $i->lines->map(fn ($l) => [
                    'description' => $l->description,
                    'quantity' => (float) $l->quantity,
                    'unit' => $l->unit,
                    'unit_price' => Money::format($l->unit_price_sen),
                    'discount' => $l->discount_sen ? Money::format($l->discount_sen) : null,
                    'amount' => Money::format($l->amount_sen + $l->tax_sen),
                ])->all(),
                'subtotal' => Money::format($i->subtotal_sen),
                'discount' => $i->discount_sen ? Money::format($i->discount_sen) : null,
                'tax' => $i->tax_sen ? Money::format($i->tax_sen) : null,
                'paid' => Money::format($i->paid_sen),
                'payments' => $i->payments->where('kind', Payment::KIND_PAYMENT)->map(fn (Payment $p) => [
                    'id' => $p->ulid,
                    'amount' => Money::format($p->amount_sen),
                    'paid_on' => $p->paid_on?->toDateString(),
                    'method' => $p->methodLabel(),
                    'reference' => $p->reference,
                    'status' => $p->status,
                    'status_label' => __([Payment::PENDING => 'Being checked', Payment::CONFIRMED => 'Received', Payment::REJECTED => 'Not matched'][$p->status] ?? $p->status),
                    'rejected_reason' => $p->status === Payment::REJECTED ? $p->rejected_reason : null,
                    'receipt_number' => $p->receipt_number,
                ])->values()->all(),
                'can_pay' => in_array($i->status, Invoice::OPEN, true) && ! $i->payments->where('status', Payment::PENDING)->count(),
                'pay_options' => in_array($i->status, Invoice::OPEN, true) ? app(PaymentDrivers::class)->options($i) : [],
                'pay_online' => app(OnlinePayments::class)->options($i),
            ];
        }

        return $data;
    }
}
