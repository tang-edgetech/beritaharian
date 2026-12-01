<?php

namespace App\Services\Billing;

use App\Exceptions\FriendlyException;
use App\Models\Area;
use App\Models\Billing\AdSlot;
use App\Models\Billing\Invoice;
use App\Models\Billing\Placement;
use App\Models\Directory\Business;
use App\Models\Directory\Sector;
use App\Models\User;
use App\Services\SiteCache;
use App\Support\Money;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Paid promotion bookings ("Sponsored" cards and shout-outs).
 *   owner books dates → staff check the text → invoice → paid → shows on its dates
 * A slot holds a set number of bookings per day (per sector or area when the slot is scoped).
 */
class PlacementService
{
    public function __construct(private OrderBilling $billing, private SiteCache $cache) {}

    /**
     * Price and availability for a booking, before it is made.
     *
     * @return array{days: int, price_sen: int, discount_sen: int, total_sen: int, discount_percent: int, available: bool, full_days: string[], message: ?string}
     */
    public function quote(Business $business, AdSlot $slot, string $startsOn, string $endsOn, ?Sector $sector, ?Area $area, ?Placement $ignore = null): array
    {
        $start = Carbon::parse($startsOn)->startOfDay();
        $end = Carbon::parse($endsOn)->startOfDay();
        $message = null;
        if ($end->lt($start)) {
            $message = 'The last day is before the first day.';
        } elseif ($start->lt(today()->addDay())) {
            $message = __('Bookings start tomorrow at the earliest, so our team has time to check them.');
        }
        $days = $end->lt($start) ? 0 : $start->diffInDays($end) + 1;
        if (! $message && $days < $slot->min_days) {
            $message = __('This slot is booked for at least :days days.', ['days' => $slot->min_days]);
        } elseif (! $message && $days > $slot->max_days) {
            $message = __('This slot can be booked for up to :days days at a time.', ['days' => $slot->max_days]);
        }
        if (! $message && $slot->scope === 'sector' && ! $sector) {
            $message = __('Please choose the section of Places this should show in.');
        }
        if (! $message && $slot->scope === 'area' && ! $area) {
            $message = __('Please choose the area this should show in.');
        }

        $full = $message ? [] : $this->fullDays($slot, $start, $end, $sector, $area, $ignore);
        if (! $message && $full) {
            $message = count($full) === 1
                ? __('This slot is fully booked on :date. Please choose other dates.', ['date' => Carbon::parse($full[0])->translatedFormat(app()->getLocale() === 'zh' ? 'n月j日' : 'j M')])
                : __('This slot is fully booked on :count of those days. Please choose other dates.', ['count' => count($full)]);
        }

        $price = $days * $slot->price_per_day_sen;
        $percent = (int) ($business->currentPlan()?->feature('slot_discount_percent') ?? 0);
        $discount = (int) round($price * min(max($percent, 0), 100) / 100);

        return [
            'days' => $days,
            'price_sen' => $price,
            'discount_sen' => $discount,
            'total_sen' => $price - $discount,
            'discount_percent' => $percent,
            'available' => $message === null,
            'full_days' => $full,
            'message' => $message,
        ];
    }

    /** @param  array{starts_on: string, ends_on: string, headline?: ?string}  $data */
    public function book(Business $business, AdSlot $slot, User $owner, array $data, ?Sector $sector, ?Area $area): Placement
    {
        if (! $slot->is_active) {
            throw new FriendlyException('This promotion slot isn’t available right now.', 'SLOT_UNAVAILABLE');
        }
        if ($business->status !== Business::ACTIVE) {
            throw new FriendlyException('Promotions can be booked once the listing is live.', 'LISTING_NOT_LIVE');
        }
        $headline = trim((string) ($data['headline'] ?? ''));
        if ($slot->kind === 'shoutout' && $headline === '') {
            throw new FriendlyException('Please write the shout-out text.', 'HEADLINE_NEEDED');
        }

        return DB::transaction(function () use ($business, $slot, $owner, $data, $sector, $area, $headline) {
            AdSlot::whereKey($slot->id)->lockForUpdate()->first(); // one booking at a time per slot, so two owners can't take the last place
            $quote = $this->quote($business, $slot, $data['starts_on'], $data['ends_on'], $sector, $area);
            if (! $quote['available']) {
                throw new FriendlyException($quote['message'], 'NOT_AVAILABLE');
            }

            return Placement::create([
                'business_id' => $business->id,
                'ad_slot_id' => $slot->id,
                'sector_id' => $slot->scope === 'sector' ? $sector?->id : null,
                'area_id' => $slot->scope === 'area' ? $area?->id : null,
                'headline' => $headline ?: null,
                'starts_on' => $data['starts_on'],
                'ends_on' => $data['ends_on'],
                'status' => Placement::REVIEW,
                'price_sen' => $quote['price_sen'],
                'discount_sen' => $quote['discount_sen'],
                'position' => (int) Placement::where('ad_slot_id', $slot->id)->max('position') + 1,
                'ordered_by' => $owner->id,
            ]);
        });
    }

    /** Staff: the text and dates are fine. Issues the invoice. */
    public function approve(Placement $placement, User $actor): Placement
    {
        if ($placement->status !== Placement::REVIEW) {
            throw new FriendlyException('Only bookings waiting for a check can be approved.', 'NOT_IN_REVIEW');
        }
        if ($placement->starts_on->lt(today())) {
            throw new FriendlyException('The first day of this booking has already passed. Reject it and ask the owner to book new dates.', 'DATES_PASSED');
        }

        return DB::transaction(function () use ($placement, $actor) {
            $placement->loadMissing(['business', 'slot', 'sector', 'area', 'orderer']);
            $slot = $placement->slot;
            $where = $placement->sector ? ' in '.$placement->sector->getTranslation('name', 'en') : ($placement->area ? ' in '.$placement->area->getTranslation('name', 'en') : '');
            $owner = $placement->orderer ?? $placement->business->members()->first() ?? $actor;
            $invoice = $this->billing->invoice($placement->business, $owner, $actor, [[
                'description' => "{$slot->getTranslation('name', 'en')}{$where}: {$placement->business->displayName()}, {$placement->starts_on->format('j M Y')} to {$placement->ends_on->format('j M Y')}",
                'quantity' => $placement->days(),
                'unit' => 'day',
                'unit_price_sen' => $slot->price_per_day_sen,
                'discount_sen' => $placement->discount_sen,
                'billable' => $placement,
            ]], $slot->getTranslation('name', 'en'));
            $placement->update(['status' => Placement::AWAITING_PAYMENT, 'invoice_id' => $invoice->id, 'reviewed_by' => $actor->id, 'reviewed_at' => now(), 'review_note' => null]);

            return $placement;
        });
    }

    public function reject(Placement $placement, User $actor, string $reason): void
    {
        if (! in_array($placement->status, [Placement::REVIEW, Placement::AWAITING_PAYMENT], true)) {
            throw new FriendlyException('Only bookings that haven’t been paid can be rejected. Cancel it instead.', 'ALREADY_PAID');
        }
        DB::transaction(function () use ($placement, $actor, $reason) {
            $this->billing->voidUnpaid($placement->invoice, 'Promotion not accepted', $actor);
            $placement->update(['status' => Placement::REJECTED, 'review_note' => trim($reason), 'reviewed_by' => $actor->id, 'reviewed_at' => now()]);
        });
    }

    /** Owner (before payment) or staff (any time). A paid booking's money is refunded or credited by finance. */
    public function cancel(Placement $placement, User $actor, bool $staff = false, ?string $reason = null): void
    {
        $allowed = $staff ? [Placement::REVIEW, Placement::AWAITING_PAYMENT, Placement::SCHEDULED] : [Placement::REVIEW, Placement::AWAITING_PAYMENT];
        if (! in_array($placement->status, $allowed, true)) {
            throw new FriendlyException($placement->status === Placement::SCHEDULED
                ? 'This booking is paid. Please contact us to change or cancel it.'
                : 'This booking has already ended or been cancelled.', 'CANNOT_CANCEL');
        }
        DB::transaction(function () use ($placement, $actor, $reason) {
            $this->billing->voidUnpaid($placement->invoice, 'Promotion cancelled', $actor);
            $placement->update(['status' => Placement::CANCELLED, 'review_note' => $reason ? trim($reason) : $placement->review_note]);
        });
        $this->cache->refresh(['sponsored']);
    }

    /** Called when the booking's invoice is fully paid. */
    public function paid(Placement $placement): void
    {
        if ($placement->status === Placement::AWAITING_PAYMENT) {
            $placement->update(['status' => Placement::SCHEDULED, 'paid_at' => now()]);
            $this->cache->refresh(['sponsored']);
        }
    }

    /** Staff edits to a booking's text (e.g. fixing a typo) and dates before it runs. */
    public function update(Placement $placement, array $data): Placement
    {
        if ($placement->status === Placement::SCHEDULED && $placement->ends_on->lt(today())) {
            throw new FriendlyException('This booking has ended.', 'ENDED');
        }
        $placement->update(array_intersect_key($data, array_flip(['headline'])));
        $this->cache->refresh(['sponsored']);

        return $placement;
    }

    /** @param  string[]  $ids  placement ulids in display order */
    public function reorder(array $ids): void
    {
        foreach ($ids as $position => $id) {
            Placement::where('ulid', $id)->update(['position' => $position]);
        }
        $this->cache->refresh(['sponsored']);
    }

    /** Bookings showing today in a slot, for the public site. */
    public function live(AdSlot $slot, ?Sector $sector = null, ?Area $area = null): Collection
    {
        return Placement::with(['business.sector', 'business.photos', 'business.logo', 'business.locations.area'])
            ->where('ad_slot_id', $slot->id)->liveOn(today())
            ->when($slot->scope === 'sector', fn ($q) => $q->where('sector_id', $sector?->id ?? 0))
            ->when($slot->scope === 'area', fn ($q) => $q->whereIn('area_id', $area ? $this->areaIds($area) : [0]))
            ->whereHas('business', fn ($q) => $q->where('status', Business::ACTIVE))
            ->orderBy('position')->orderBy('id')
            ->limit(max($slot->capacity, 1))->get();
    }

    /** @return string[] Y-m-d days in the range where the slot is already full */
    private function fullDays(AdSlot $slot, Carbon $start, Carbon $end, ?Sector $sector, ?Area $area, ?Placement $ignore): array
    {
        $bookings = Placement::where('ad_slot_id', $slot->id)->whereIn('status', Placement::HOLDING)
            ->whereDate('starts_on', '<=', $end)->whereDate('ends_on', '>=', $start)
            ->when($ignore, fn ($q) => $q->whereKeyNot($ignore->id))
            ->when($slot->scope === 'sector', fn ($q) => $q->where('sector_id', $sector?->id))
            ->when($slot->scope === 'area', fn ($q) => $q->where('area_id', $area?->id))
            ->get(['starts_on', 'ends_on']);
        $full = [];
        for ($day = $start->copy(); $day->lte($end); $day->addDay()) {
            $taken = $bookings->filter(fn ($b) => $b->starts_on->lte($day) && $b->ends_on->gte($day))->count();
            if ($taken >= $slot->capacity) {
                $full[] = $day->toDateString();
            }
        }

        return $full;
    }

    /** An area booking shows in that area; a district page also shows its localities' bookings. */
    private function areaIds(Area $area): array
    {
        return $area->selfAndChildIds();
    }

    public static function priceLabel(AdSlot $slot): string
    {
        return Money::format($slot->price_per_day_sen).' a day';
    }

    /** Is an invoice this booking's own, still waiting? */
    public static function awaiting(Placement $p): bool
    {
        return $p->status === Placement::AWAITING_PAYMENT && $p->invoice && in_array($p->invoice->status, Invoice::OPEN, true);
    }
}
