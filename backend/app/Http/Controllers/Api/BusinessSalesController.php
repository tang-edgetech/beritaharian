<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Http\Resources\Billing\SalesPresent;
use App\Models\Area;
use App\Models\Billing\AdSlot;
use App\Models\Billing\Customer;
use App\Models\Billing\Invoice;
use App\Models\Billing\Payment;
use App\Models\Billing\Placement;
use App\Models\Billing\Plan;
use App\Models\Billing\Subscription;
use App\Models\Directory\Business;
use App\Models\Directory\Sector;
use App\Services\Billing\BillingService;
use App\Services\Billing\DocumentService;
use App\Services\Billing\PlacementService;
use App\Services\Billing\SubscriptionService;
use App\Services\Payments\OnlinePayments;
use App\Services\Sites\SiteStats;
use App\Support\Money;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;

/** A business owner's plan, promotion bookings, invoices and page stats (public site, /business/{id}/...). */
class BusinessSalesController extends Controller
{
    public function __construct(private SubscriptionService $subscriptions, private PlacementService $placements) {}

    // ---- plan ---------------------------------------------------------------

    /** GET /me/businesses/{business}/plan */
    public function plan(Request $request, Business $business): JsonResponse
    {
        $this->ensureManager($request, $business);
        $live = $business->liveSubscription();
        $current = $business->currentPlan();

        return response()->json(['data' => [
            'current_plan' => $current ? SalesPresent::plan($current) : null,
            'subscription' => $live ? SalesPresent::subscription($live->load(['plan', 'invoice'])) : null,
            'pending' => ($p = $business->subscriptions()->where('status', Subscription::PENDING)->with(['plan', 'invoice'])->first()) ? SalesPresent::subscription($p) : null,
            'plans' => Plan::where('is_active', true)->ordered()->get()->map(fn ($p) => SalesPresent::plan($p)),
            'features' => SalesPresent::featureList(),
            'history' => $business->subscriptions()->with(['plan', 'invoice'])->whereNotIn('status', [Subscription::PENDING])->limit(20)->get()->map(fn ($s) => SalesPresent::subscription($s)),
            'photos_used' => $business->photos()->count(),
        ]]);
    }

    /** POST /me/businesses/{business}/plan { plan } */
    public function orderPlan(Request $request, Business $business): JsonResponse
    {
        $this->ensureManager($request, $business);
        $data = $request->validate(['plan' => ['required', 'string']]);
        $plan = Plan::where('slug', $data['plan'])->first() ?? throw new FriendlyException('Please choose a plan.', 'PLAN_NEEDED');
        $subscription = $this->subscriptions->order($business, $plan, $request->user());

        return response()->json([
            'message' => __('Your order is in. Invoice :number is ready: pay it and the plan starts as soon as we confirm the payment.', ['number' => $subscription->invoice->number]),
            'data' => SalesPresent::subscription($subscription),
        ], 201);
    }

    /** POST /me/businesses/{business}/plan/{subscription}/cancel */
    public function cancelPlan(Request $request, Business $business, Subscription $subscription): JsonResponse
    {
        $this->ensureManager($request, $business);
        $this->ensureOwn($subscription->business_id, $business);
        $wasPending = $subscription->status === Subscription::PENDING;
        $this->subscriptions->cancel($subscription, $request->user());
        $subscription->refresh()->load(['plan', 'invoice']);

        return response()->json([
            'message' => $wasPending ? __('Order cancelled. Its invoice is cancelled too.') : __('Your plan will stop on :date. Until then you keep its perks.', ['date' => $subscription->current_period_end?->translatedFormat(app()->getLocale() === 'zh' ? 'Y年n月j日' : 'j M Y')]),
            'data' => SalesPresent::subscription($subscription),
        ]);
    }

    /** POST /me/businesses/{business}/plan/{subscription}/resume */
    public function resumePlan(Request $request, Business $business, Subscription $subscription): JsonResponse
    {
        $this->ensureManager($request, $business);
        $this->ensureOwn($subscription->business_id, $business);
        $this->subscriptions->resume($subscription);

        return response()->json(['message' => __('Your plan will carry on. We’ll send the renewal invoice before it ends.'), 'data' => SalesPresent::subscription($subscription->refresh()->load(['plan', 'invoice']))]);
    }

    // ---- promotions ---------------------------------------------------------

    /** GET /me/businesses/{business}/promotions */
    public function promotions(Request $request, Business $business): JsonResponse
    {
        $this->ensureManager($request, $business);

        return response()->json(['data' => [
            'slots' => AdSlot::where('is_active', true)->ordered()->get()->map(fn ($s) => SalesPresent::slot($s)),
            'bookings' => $business->placements()->with(['slot', 'sector', 'area', 'invoice'])->limit(50)->get()->map(fn ($p) => SalesPresent::placement($p)),
            'discount_percent' => (int) ($business->currentPlan()?->feature('slot_discount_percent') ?? 0),
        ]]);
    }

    /** POST /me/businesses/{business}/promotions/quote { slot, starts_on, ends_on, sector?, area? } */
    public function quote(Request $request, Business $business): JsonResponse
    {
        $this->ensureManager($request, $business);
        [$slot, $data, $sector, $area] = $this->bookingInput($request);
        $quote = $this->placements->quote($business, $slot, $data['starts_on'], $data['ends_on'], $sector, $area);

        return response()->json(['data' => $quote + [
            'price' => Money::format($quote['price_sen']),
            'discount' => $quote['discount_sen'] ? Money::format($quote['discount_sen']) : null,
            'total' => Money::format($quote['total_sen']),
        ]]);
    }

    /** POST /me/businesses/{business}/promotions { slot, starts_on, ends_on, sector?, area?, headline? } */
    public function book(Request $request, Business $business): JsonResponse
    {
        $this->ensureManager($request, $business);
        [$slot, $data, $sector, $area] = $this->bookingInput($request);
        $placement = $this->placements->book($business, $slot, $request->user(), $data, $sector, $area);

        return response()->json([
            'message' => __('Booking received. Our team will check it within a working day, then send the invoice.'),
            'data' => SalesPresent::placement($placement->load(['slot', 'sector', 'area', 'invoice'])),
        ], 201);
    }

    /** POST /me/businesses/{business}/promotions/{placement}/cancel */
    public function cancelBooking(Request $request, Business $business, Placement $placement): JsonResponse
    {
        $this->ensureManager($request, $business);
        $this->ensureOwn($placement->business_id, $business);
        $this->placements->cancel($placement, $request->user());

        return response()->json(['message' => __('Booking cancelled.'), 'data' => SalesPresent::placement($placement->refresh()->load(['slot', 'sector', 'area', 'invoice']))]);
    }

    // ---- invoices -------------------------------------------------------------

    /** GET /me/businesses/{business}/invoices */
    public function invoices(Request $request, Business $business): JsonResponse
    {
        $this->ensureManager($request, $business);
        $page = Invoice::whereIn('customer_id', $this->customerIds($business))->where('status', '!=', Invoice::DRAFT)
            ->latest('issue_date')->latest('id')->paginate(20);

        return response()->json([
            'data' => collect($page->items())->map(fn ($i) => SalesPresent::ownerInvoice($i)),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'per_page' => $page->perPage(), 'total' => $page->total()],
        ]);
    }

    /** GET /me/businesses/{business}/invoices/{number} */
    public function invoice(Request $request, Business $business, string $number): JsonResponse
    {
        $this->ensureManager($request, $business);

        return response()->json(['data' => SalesPresent::ownerInvoice($this->findInvoice($business, $number)->load(['lines', 'payments']), true)]);
    }

    /** GET /me/businesses/{business}/invoices/{number}/pdf */
    public function invoicePdf(Request $request, Business $business, string $number, DocumentService $documents): Response
    {
        $this->ensureManager($request, $business);
        $invoice = $this->findInvoice($business, $number);

        return $documents->invoice($invoice)->download($documents->filename($invoice->number, 'pdf'));
    }

    /** GET /me/businesses/{business}/receipts/{payment}/pdf: the official receipt once a payment is confirmed. */
    public function receiptPdf(Request $request, Business $business, Payment $payment, DocumentService $documents): Response
    {
        $this->ensureManager($request, $business);
        if (! in_array($payment->customer_id, $this->customerIds($business), true) || $payment->status !== Payment::CONFIRMED) {
            throw new FriendlyException('We couldn’t find that receipt.', 'NOT_FOUND', 404);
        }

        return $documents->receipt($payment)->download($documents->filename($payment->receipt_number, 'pdf'));
    }

    /** POST /me/businesses/{business}/invoices/{number}/payments (multipart) { slip, amount, paid_on, reference? } */
    public function pay(Request $request, Business $business, string $number, BillingService $billing): JsonResponse
    {
        $this->ensureManager($request, $business);
        $invoice = $this->findInvoice($business, $number);
        $data = $request->validate([
            'slip' => ['required', 'file', 'mimes:jpg,jpeg,png,webp,heic,pdf', 'max:8192'],
            'amount' => ['required', 'numeric', 'min:0.01'],
            'paid_on' => ['required', 'date', 'before_or_equal:today', 'after_or_equal:'.now()->subDays(60)->toDateString()],
            'reference' => ['nullable', 'string', 'max:120'],
            'method' => ['nullable', Rule::in(['bank_transfer', 'duitnow'])],
        ], [
            'slip.required' => __('Please add a photo or PDF of your bank slip.'),
            'paid_on.before_or_equal' => __('The payment date can’t be in the future.'),
        ]);
        if ($invoice->payments()->where('status', Payment::PENDING)->exists()) {
            throw new FriendlyException('We are still checking the slip you sent for this invoice. You’ll hear from us soon.', 'SLIP_WAITING');
        }

        $payment = DB::transaction(function () use ($request, $invoice, $data, $billing) {
            $path = $request->file('slip')->store('billing/slips', 'local');
            $payment = $billing->recordPayment($invoice, [
                'kind' => Payment::KIND_PAYMENT,
                'method' => $data['method'] ?? 'bank_transfer',
                'reference' => $data['reference'] ?? null,
                'amount' => $data['amount'],
                'paid_on' => $data['paid_on'],
                'slip_path' => $path,
                'notes' => 'Bank slip uploaded by the business owner.',
            ], $request->user(), false);
            $payment->forceFill(['driver' => 'manual', 'submitted_by' => $request->user()->id])->save();

            return $payment;
        });

        return response()->json([
            'message' => __('Thank you. We’ll check your slip and confirm the payment, usually within one working day.'),
            'data' => SalesPresent::ownerInvoice($invoice->fresh(['lines', 'payments']), true),
        ], 201);
    }

    /**
     * POST /me/businesses/{business}/invoices/{number}/checkout { method, choice? }: opens an online payment for
     * the whole balance and answers with the gateway page to send the payer to.
     */
    public function checkout(Request $request, Business $business, string $number, OnlinePayments $online): JsonResponse
    {
        $this->ensureManager($request, $business);
        $invoice = $this->findInvoice($business, $number);
        $data = $request->validate([
            'method' => ['required', 'string', Rule::in(array_keys(OnlinePayments::METHODS))],
            'choice' => ['nullable', 'string', 'max:40'],
        ]);

        // back to the same invoice page, in the payer's language
        $locale = app()->getLocale();
        $returnPath = ($locale === 'en' ? '' : '/'.$locale).'/my-business/'.$business->getRouteKey().'/invoices/'.rawurlencode($invoice->number);

        return response()->json([
            'redirect_url' => $online->start($invoice, $request->user(), $data['method'], $data['choice'] ?? null, $returnPath),
        ]);
    }

    // ---- stats ----------------------------------------------------------------

    /** GET /me/businesses/{business}/stats: page views and contact taps, last 30 days (plan perk). */
    public function stats(Request $request, Business $business, SiteStats $siteStats): JsonResponse
    {
        $this->ensureManager($request, $business);
        $plan = $business->currentPlan();
        // website stats come with the website, whether or not the plan has the page-stats perk
        $site = $business->site;
        $website = $site && ($site->published_at || $site->views) ? $siteStats->summary($site) : null;
        if (! $plan?->feature('stats')) {
            return response()->json(['data' => ['available' => false, 'days' => [], 'totals' => null, 'website' => $website]]);
        }
        $from = today()->subDays(29);
        $rows = DB::table('business_daily_views')->where('business_id', $business->id)->where('day', '>=', $from->toDateString())->get()->keyBy(fn ($r) => (string) substr($r->day, 0, 10));
        $days = [];
        for ($d = $from->copy(); $d->lte(today()); $d->addDay()) {
            $row = $rows[$d->toDateString()] ?? null;
            $days[] = ['day' => $d->toDateString(), 'views' => (int) ($row->views ?? 0), 'contact_clicks' => (int) ($row->contact_clicks ?? 0), 'website_clicks' => (int) ($row->website_clicks ?? 0)];
        }

        return response()->json(['data' => [
            'available' => true,
            'days' => $days,
            'totals' => ['views' => array_sum(array_column($days, 'views')), 'contact_clicks' => array_sum(array_column($days, 'contact_clicks')), 'website_clicks' => array_sum(array_column($days, 'website_clicks'))],
            'promotion_clicks' => (int) $business->placements()->sum('clicks'),
            'website' => $website,
        ]]);
    }

    // ---- helpers --------------------------------------------------------------

    /** @return array{0: AdSlot, 1: array, 2: ?Sector, 3: ?Area} */
    private function bookingInput(Request $request): array
    {
        $data = $request->validate([
            'slot' => ['required', 'string'],
            'starts_on' => ['required', 'date'],
            'ends_on' => ['required', 'date'],
            'sector' => ['nullable', 'string'],
            'area' => ['nullable', 'string'],
            'headline' => ['nullable', 'string', 'max:120'],
        ]);
        $slot = AdSlot::where('slug', $data['slot'])->where('is_active', true)->first() ?? throw new FriendlyException('Please choose where your promotion should show.', 'SLOT_NEEDED');

        return [
            $slot,
            $data,
            isset($data['sector']) ? Sector::where('slug', $data['sector'])->first() : null,
            isset($data['area']) ? Area::where('slug', $data['area'])->first() : null,
        ];
    }

    /** @return int[] */
    private function customerIds(Business $business): array
    {
        return Customer::where('business_id', $business->id)->pluck('id')->all();
    }

    private function findInvoice(Business $business, string $number): Invoice
    {
        return Invoice::whereIn('customer_id', $this->customerIds($business))->where('number', $number)->where('status', '!=', Invoice::DRAFT)->first()
            ?? throw new FriendlyException('We couldn’t find that invoice.', 'NOT_FOUND', 404);
    }

    private function ensureOwn(int $businessId, Business $business): void
    {
        if ($businessId !== $business->id) {
            throw new FriendlyException('We couldn’t find that for this place.', 'NOT_FOUND', 404);
        }
    }

    private function ensureManager(Request $request, Business $business): void
    {
        if (! $business->isManagedBy($request->user())) {
            throw new FriendlyException('Only the people who manage this place can open this page.', 'NOT_MANAGER', 403);
        }
    }
}
