<?php

namespace App\Services\Billing;

use App\Exceptions\FriendlyException;
use App\Models\Billing\Invoice;
use App\Models\Billing\Plan;
use App\Models\Billing\Subscription;
use App\Models\Directory\Business;
use App\Models\User;
use App\Services\SettingService;
use App\Services\SiteCache;
use App\Support\Money;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Plans for listings. Ordering makes an invoice; paying it in full switches the plan on.
 * Renewal invoices go out before the period ends; an unpaid renewal keeps the perks for the
 * grace days (past_due), then the listing goes back to the free plan (expired).
 */
class SubscriptionService
{
    public function __construct(private OrderBilling $billing, private SettingService $settings, private SiteCache $cache) {}

    public function order(Business $business, Plan $plan, User $owner): Subscription
    {
        if (! $plan->is_active || $plan->isFree()) {
            throw new FriendlyException('This plan can’t be ordered.', 'PLAN_UNAVAILABLE');
        }
        if ($business->status !== Business::ACTIVE) {
            throw new FriendlyException('Plans can be ordered once the listing is live.', 'LISTING_NOT_LIVE');
        }
        if ($business->subscriptions()->where('status', Subscription::PENDING)->exists()) {
            throw new FriendlyException('You already have a plan order waiting for payment. Pay it or cancel it first.', 'ORDER_WAITING');
        }
        $live = $business->liveSubscription();
        if ($live && $live->plan_id === $plan->id) {
            throw new FriendlyException('This listing is already on that plan.', 'SAME_PLAN');
        }

        return DB::transaction(function () use ($business, $plan, $owner) {
            $subscription = Subscription::create([
                'business_id' => $business->id,
                'plan_id' => $plan->id,
                'status' => Subscription::PENDING,
                'price_sen' => $plan->price_sen,
                'interval' => $plan->interval,
                'ordered_by' => $owner->id,
            ]);
            $invoice = $this->billing->invoice($business, $owner, $owner, [[
                'description' => "{$plan->getTranslation('name', 'en')} plan for {$business->displayName()}, 1 {$plan->interval} from payment",
                'quantity' => 1,
                'unit' => $plan->interval,
                'unit_price_sen' => $plan->price_sen,
                'billable' => $subscription,
            ]], "{$plan->getTranslation('name', 'en')} plan");
            $subscription->update(['invoice_id' => $invoice->id]);

            return $subscription->fresh(['plan', 'invoice']);
        });
    }

    /** Called when an invoice billing this subscription is fully paid. */
    public function paid(Subscription $subscription, Invoice $invoice): void
    {
        DB::transaction(function () use ($subscription) {
            $subscription = Subscription::whereKey($subscription->id)->lockForUpdate()->first();
            if ($subscription->status === Subscription::PENDING) {
                // a new plan replaces whatever the listing had
                Subscription::where('business_id', $subscription->business_id)->whereKeyNot($subscription->id)->live()
                    ->update(['status' => Subscription::CANCELLED, 'cancelled_at' => now(), 'cancel_at_period_end' => false]);
                $start = today();
                $subscription->fill(['status' => Subscription::ACTIVE, 'current_period_start' => $start, 'current_period_end' => $this->periodEnd($start, $subscription->interval), 'activated_at' => now()]);
            } elseif ($subscription->isLive()) {
                // a renewal: the next period follows on from the last one
                $start = $subscription->current_period_end->copy()->addDay();
                if ($start->lt(today())) {
                    $start = today();
                }
                $subscription->fill(['status' => Subscription::ACTIVE, 'current_period_start' => $start, 'current_period_end' => $this->periodEnd($start, $subscription->interval)]);
            } else {
                return; // cancelled or expired before the money arrived: finance refunds or credits by hand
            }
            $subscription->save();
        });
        $this->refreshListing($subscription);
    }

    /** Owner: stop at the end of the paid period. A plan still waiting for payment is cancelled at once. */
    public function cancel(Subscription $subscription, User $actor, bool $immediately = false): void
    {
        DB::transaction(function () use ($subscription, $actor, $immediately) {
            if ($subscription->status === Subscription::PENDING) {
                $subscription->update(['status' => Subscription::CANCELLED, 'cancelled_at' => now()]);
                $this->billing->voidUnpaid($subscription->invoice, 'Plan order cancelled', $actor);

                return;
            }
            if (! $subscription->isLive()) {
                throw new FriendlyException('This plan has already ended.', 'NOT_LIVE');
            }
            if ($immediately) {
                $subscription->update(['status' => Subscription::CANCELLED, 'cancelled_at' => now(), 'cancel_at_period_end' => false]);
                $this->billing->voidUnpaid($subscription->invoice, 'Plan cancelled', $actor);
            } else {
                $subscription->update(['cancel_at_period_end' => true, 'cancelled_at' => now()]);
            }
        });
        $this->refreshListing($subscription);
    }

    /** Owner changed their mind before the period ended. */
    public function resume(Subscription $subscription): void
    {
        if (! $subscription->isLive() || ! $subscription->cancel_at_period_end) {
            throw new FriendlyException('This plan isn’t set to stop.', 'NOT_CANCELLING');
        }
        $subscription->update(['cancel_at_period_end' => false, 'cancelled_at' => null]);
    }

    /**
     * Daily: renewal invoices, ending periods, and stale orders.
     *
     * @return array{renewals: int, past_due: int, ended: int, stale: int}
     */
    public function daily(?User $system = null): array
    {
        $counts = ['renewals' => 0, 'past_due' => 0, 'ended' => 0, 'stale' => 0];
        $today = today();
        $renewDays = (int) $this->settings->get('billing', 'renewal_notice_days', 7);
        $grace = (int) $this->settings->get('billing', 'grace_days', 7);

        // 1. renewal invoices a week before the end
        Subscription::with(['business', 'plan', 'invoice', 'orderer'])->live()->where('cancel_at_period_end', false)
            ->whereDate('current_period_end', '<=', $today->copy()->addDays($renewDays))
            ->each(function (Subscription $s) use (&$counts, $system, $renewDays) {
                $last = $s->invoice;
                if ($last && in_array($last->status, Invoice::OPEN, true)) {
                    return; // already invoiced and waiting
                }
                if ($last && $last->status !== Invoice::VOID && $last->issue_date?->gte($s->current_period_end->copy()->subDays($renewDays + 1))) {
                    return; // this period's renewal was already billed (and paid)
                }
                $owner = $s->orderer ?? $s->business->members()->first();
                if (! $owner) {
                    return;
                }
                $next = $s->current_period_end->copy()->addDay();
                $invoice = $this->billing->invoice($s->business, $owner, $system ?? $owner, [[
                    'description' => "{$s->plan->getTranslation('name', 'en')} plan for {$s->business->displayName()}, {$next->format('j M Y')} to {$this->periodEnd($next, $s->interval)->format('j M Y')}",
                    'quantity' => 1,
                    'unit' => $s->interval,
                    'unit_price_sen' => $s->plan->is_active ? $s->plan->price_sen : $s->price_sen,
                    'billable' => $s,
                ]], "{$s->plan->getTranslation('name', 'en')} plan renewal");
                $s->update(['invoice_id' => $invoice->id]);
                $counts['renewals']++;
            });

        // 2. periods that have ended
        Subscription::with('invoice')->live()->whereDate('current_period_end', '<', $today)->each(function (Subscription $s) use (&$counts, $today, $grace, $system) {
            if ($s->cancel_at_period_end) {
                $s->update(['status' => Subscription::CANCELLED]);
                $counts['ended']++;
            } elseif ($s->status === Subscription::ACTIVE) {
                $s->update(['status' => Subscription::PAST_DUE]);
                $counts['past_due']++;
            } elseif ($s->current_period_end->copy()->addDays($grace)->lt($today)) {
                $s->update(['status' => Subscription::EXPIRED]);
                if ($system) {
                    $this->billing->voidUnpaid($s->invoice, 'Plan not renewed', $system);
                }
                $counts['ended']++;
            } else {
                return;
            }
            $this->refreshListing($s);
        });

        // 3. first orders never paid
        Subscription::with('invoice')->where('status', Subscription::PENDING)->where('created_at', '<', now()->subDays(30))->each(function (Subscription $s) use (&$counts, $system) {
            $s->update(['status' => Subscription::CANCELLED, 'cancelled_at' => now()]);
            if ($system) {
                $this->billing->voidUnpaid($s->invoice, 'Plan order not paid within 30 days', $system);
            }
            $counts['stale']++;
        });

        return $counts;
    }

    public function periodEnd(Carbon $start, string $interval): Carbon
    {
        return ($interval === 'year' ? $start->copy()->addYearNoOverflow() : $start->copy()->addMonthNoOverflow())->subDay();
    }

    public static function priceLabel(Plan $plan): string
    {
        return $plan->isFree() ? 'Free' : Money::format($plan->price_sen).' a '.$plan->interval;
    }

    private function refreshListing(Subscription $s): void
    {
        $slug = $s->business?->slug;
        // a plan starting or ending also brings the business's website online or takes it offline
        $this->cache->refresh(array_filter(['places', 'sites', $slug ? "place-{$slug}" : null, $slug ? "site-{$slug}" : null]));
    }
}
