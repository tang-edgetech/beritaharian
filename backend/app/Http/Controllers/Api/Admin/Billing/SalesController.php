<?php

namespace App\Http\Controllers\Api\Admin\Billing;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Http\Resources\Billing\SalesPresent;
use App\Models\Billing\Placement;
use App\Models\Billing\Subscription;
use App\Services\Billing\PlacementService;
use App\Services\Billing\SubscriptionService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;

/** Staff view of plan subscriptions and promotion bookings: check bookings, order slots, cancel. */
class SalesController extends Controller
{
    private const PLACEMENT_WITH = ['business.sector', 'business.photos', 'business.logo', 'business.locations.area', 'slot', 'sector', 'area', 'invoice', 'orderer', 'reviewer'];

    public function __construct(private SubscriptionService $subscriptions, private PlacementService $placements) {}

    // ---- subscriptions --------------------------------------------------------

    /** GET /admin/billing/subscriptions?filter[status][]=&filter[plan]=&filter[q]=&filter[ending]=30 */
    public function subscriptions(Request $request): JsonResponse
    {
        $page = QueryBuilder::for(Subscription::query()->with(['business.sector', 'plan', 'invoice', 'orderer']))
            ->allowedFilters(
                AllowedFilter::callback('status', fn (Builder $q, $v) => $q->whereIn('status', (array) $v)),
                AllowedFilter::callback('plan', fn (Builder $q, $v) => $q->whereHas('plan', fn (Builder $p) => $p->whereIn('slug', (array) $v))),
                AllowedFilter::callback('ending', fn (Builder $q, $v) => $q->live()->whereDate('current_period_end', '<=', today()->addDays((int) $v))),
                AllowedFilter::callback('q', fn (Builder $q, $v) => $q->whereHas('business', fn (Builder $b) => $b->where('search_text', 'like', "%{$v}%")->orWhere('slug', 'like', "%{$v}%"))),
            )
            ->allowedSorts('created_at', 'current_period_end', 'price_sen')
            ->defaultSort('-created_at')
            ->paginate($this->perPage($request))->withQueryString();

        return response()->json([
            'data' => collect($page->items())->map(fn ($s) => SalesPresent::subscription($s, true)),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'per_page' => $page->perPage(), 'total' => $page->total(), 'from' => $page->firstItem(), 'to' => $page->lastItem()],
        ]);
    }

    public function subscription(Subscription $subscription): JsonResponse
    {
        return response()->json(['data' => SalesPresent::subscription($subscription->load(['business', 'plan', 'invoice', 'orderer']), true) + [
            'invoices' => $subscription->invoiceLines()->with('invoice')->get()->pluck('invoice')->filter()->unique('id')->map(fn ($i) => SalesPresent::invoiceRef($i))->values(),
        ]]);
    }

    /** POST /admin/billing/subscriptions/{subscription}/cancel { immediately } */
    public function cancelSubscription(Request $request, Subscription $subscription): JsonResponse
    {
        $data = $request->validate(['immediately' => ['sometimes', 'boolean']]);
        $this->subscriptions->cancel($subscription, $request->user(), (bool) ($data['immediately'] ?? false));

        return response()->json(['message' => ($data['immediately'] ?? false) ? 'Plan stopped. The listing is back on the free plan.' : 'The plan will stop at the end of its period.', 'data' => SalesPresent::subscription($subscription->refresh()->load(['business', 'plan', 'invoice', 'orderer']), true)]);
    }

    // ---- promotion bookings ---------------------------------------------------

    /** GET /admin/billing/placements?filter[queue]=review|awaiting|upcoming|live|ended|closed&filter[slot]=&filter[q]= */
    public function placements(Request $request): JsonResponse
    {
        $today = today();
        $page = QueryBuilder::for(Placement::query()->with(self::PLACEMENT_WITH))
            ->allowedFilters(
                AllowedFilter::callback('queue', fn (Builder $q, $v) => match ($v) {
                    'review' => $q->where('status', Placement::REVIEW),
                    'awaiting' => $q->where('status', Placement::AWAITING_PAYMENT),
                    'upcoming' => $q->where('status', Placement::SCHEDULED)->whereDate('starts_on', '>', $today),
                    'live' => $q->liveOn($today),
                    'ended' => $q->where('status', Placement::SCHEDULED)->whereDate('ends_on', '<', $today),
                    'closed' => $q->whereIn('status', [Placement::REJECTED, Placement::CANCELLED]),
                    default => $q,
                }),
                AllowedFilter::callback('slot', fn (Builder $q, $v) => $q->whereHas('slot', fn (Builder $s) => $s->whereIn('slug', (array) $v))),
                AllowedFilter::callback('from', fn (Builder $q, $v) => $q->whereDate('ends_on', '>=', $v)),
                AllowedFilter::callback('to', fn (Builder $q, $v) => $q->whereDate('starts_on', '<=', $v)),
                AllowedFilter::callback('q', fn (Builder $q, $v) => $q->where(fn (Builder $w) => $w->where('headline', 'like', "%{$v}%")
                    ->orWhereHas('business', fn (Builder $b) => $b->where('search_text', 'like', "%{$v}%")->orWhere('slug', 'like', "%{$v}%")))),
            )
            ->allowedSorts('created_at', 'starts_on', 'ends_on', 'position', 'clicks')
            ->defaultSort('starts_on')
            ->paginate($this->perPage($request))->withQueryString();

        return response()->json([
            'data' => collect($page->items())->map(fn ($p) => SalesPresent::placement($p, true)),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'per_page' => $page->perPage(), 'total' => $page->total(), 'from' => $page->firstItem(), 'to' => $page->lastItem()],
        ]);
    }

    public function placement(Placement $placement): JsonResponse
    {
        return response()->json(['data' => SalesPresent::placement($placement->load(self::PLACEMENT_WITH), true)]);
    }

    /** POST /admin/billing/placements/{placement}/decide { action: approve|reject|cancel, reason? } */
    public function decide(Request $request, Placement $placement): JsonResponse
    {
        $data = $request->validate([
            'action' => ['required', Rule::in(['approve', 'reject', 'cancel'])],
            'reason' => [Rule::requiredIf(in_array($request->input('action'), ['reject', 'cancel'], true)), 'nullable', 'string', 'max:500'],
        ], ['reason.required' => 'Please write a short reason. The owner will see it.']);
        $message = match ($data['action']) {
            'approve' => tap('Approved. The invoice has been sent to the owner.', fn () => $this->placements->approve($placement, $request->user())),
            'reject' => tap('Booking not accepted. The owner will see your reason.', fn () => $this->placements->reject($placement, $request->user(), $data['reason'])),
            'cancel' => tap($placement->status === Placement::SCHEDULED
                ? 'Booking cancelled. It was paid, so please refund or credit the owner from its invoice.'
                : 'Booking cancelled.', fn () => $this->placements->cancel($placement, $request->user(), true, $data['reason'])),
        };

        return response()->json(['message' => $message, 'data' => SalesPresent::placement($placement->refresh()->load(self::PLACEMENT_WITH), true)]);
    }

    /** POST /admin/billing/placements/bulk { action: approve, ids[] } */
    public function bulk(Request $request): JsonResponse
    {
        $data = $request->validate(['action' => ['required', Rule::in(['approve'])], 'ids' => ['required', 'array', 'max:100'], 'ids.*' => ['string']]);
        $done = 0;
        $skipped = 0;
        foreach (Placement::whereIn('ulid', $data['ids'])->get() as $placement) {
            try {
                $this->placements->approve($placement, $request->user());
                $done++;
            } catch (FriendlyException) {
                $skipped++;
            }
        }
        $message = $done === 1 ? '1 booking approved and invoiced.' : "{$done} bookings approved and invoiced.";
        if ($skipped) {
            $message .= " {$skipped} skipped (already checked, or their dates have passed).";
        }

        return response()->json(['message' => $message, 'done' => $done, 'skipped' => $skipped]);
    }

    /** PUT /admin/billing/placements/{placement} { headline } : fix the text before it runs. */
    public function updatePlacement(Request $request, Placement $placement): JsonResponse
    {
        $data = $request->validate(['headline' => ['nullable', 'string', 'max:120']]);
        $this->placements->update($placement, $data);

        return response()->json(['message' => 'Booking saved.', 'data' => SalesPresent::placement($placement->refresh()->load(self::PLACEMENT_WITH), true)]);
    }

    /** PUT /admin/billing/placements/order { ids: ulid[] } : the order bookings show in, inside a slot. */
    public function reorder(Request $request): JsonResponse
    {
        $data = $request->validate(['ids' => ['required', 'array'], 'ids.*' => ['string']]);
        $this->placements->reorder($data['ids']);

        return response()->json(['message' => 'Order saved.']);
    }
}
