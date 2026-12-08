<?php

namespace App\Http\Controllers\Api\Admin\Billing;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Http\Resources\Billing\CheckoutResource;
use App\Models\Billing\PaymentCheckout;
use App\Services\Payments\OnlinePayments;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\AllowedSort;
use Spatie\QueryBuilder\QueryBuilder;
use Throwable;

/** Finance › Online Payments: every "Pay online" attempt, re-checking with the gateway, and settling ones that need review. */
class OnlinePaymentController extends Controller
{
    public function __construct(private OnlinePayments $payments) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $checkouts = QueryBuilder::for(PaymentCheckout::query()->with(['invoice.customer', 'user', 'payment']))
            ->allowedFilters(
                AllowedFilter::callback('q', fn (Builder $q, $value) => $q->where(fn (Builder $w) => $w
                    ->where('gateway_ref', 'like', "%{$value}%")
                    ->orWhere('gateway_txn', 'like', "%{$value}%")
                    ->orWhereHas('invoice', fn (Builder $i) => $i->where('number', 'like', "%{$value}%")
                        ->orWhereHas('customer', fn (Builder $c) => $c->withTrashed()->where('name', 'like', "%{$value}%")))
                    ->orWhereHas('user', fn (Builder $u) => $u->where('name', 'like', "%{$value}%")->orWhere('email', 'like', "%{$value}%")))),
                AllowedFilter::callback('status', fn (Builder $q, $value) => $q->whereIn('status', (array) $value)),
                AllowedFilter::exact('gateway', 'driver'),
                AllowedFilter::exact('method'),
                AllowedFilter::callback('from', fn (Builder $q, $value) => $q->whereDate('created_at', '>=', $value)),
                AllowedFilter::callback('to', fn (Builder $q, $value) => $q->whereDate('created_at', '<=', $value)),
            )
            ->allowedSorts('created_at', 'paid_at', AllowedSort::field('amount', 'amount_sen'))
            ->defaultSort('-created_at')
            ->paginate($this->perPage($request))
            ->withQueryString();

        return CheckoutResource::collection($checkouts);
    }

    public function show(PaymentCheckout $checkout): CheckoutResource
    {
        return new CheckoutResource($checkout->load(['invoice.customer', 'user', 'payment.invoice', 'resolver']));
    }

    /** POST …/{checkout}/recheck: ask the gateway now. */
    public function recheck(PaymentCheckout $checkout): JsonResponse
    {
        if (! $checkout->canRecheck()) {
            throw new FriendlyException('There is nothing to check for this payment.', 'CHECKOUT_NOT_CHECKABLE');
        }
        $before = $checkout->status;
        $after = $this->payments->recheck($checkout);

        $message = match (true) {
            $after->status === PaymentCheckout::PAID => 'The gateway has the money. The payment and its receipt are now recorded.',
            $after->status === PaymentCheckout::REVIEW => 'The gateway has the money, but it couldn\'t be applied to the invoice. It now needs review.',
            $after->status !== $before => 'Checked. '.(PaymentCheckout::STATUS_LABELS[$after->status] ?? $after->status).' at the gateway.',
            default => 'Checked. The gateway has no payment for this yet.',
        };

        return response()->json(['message' => $message, 'data' => new CheckoutResource($after->load(['invoice.customer', 'user', 'payment.invoice', 'resolver']))]);
    }

    /** POST …/bulk { action: recheck, ids[] } */
    public function bulk(Request $request): JsonResponse
    {
        $data = $request->validate([
            'action' => ['required', Rule::in(['recheck'])],
            'ids' => ['required', 'array', 'min:1', 'max:50'],
            'ids.*' => ['string'],
        ]);

        $checked = 0;
        $paid = 0;
        $problems = [];
        foreach (PaymentCheckout::whereIn('ulid', $data['ids'])->orderBy('id')->get() as $checkout) {
            if (! $checkout->canRecheck()) {
                continue;
            }
            try {
                $after = $this->payments->recheck($checkout);
                $checked++;
                $paid += in_array($after->status, [PaymentCheckout::PAID, PaymentCheckout::REVIEW], true) ? 1 : 0;
            } catch (FriendlyException $e) {
                $problems[] = $e->getMessage();
            } catch (Throwable $e) {
                report($e);
                $problems[] = 'One payment could not be checked.';
            }
        }
        $skipped = count($data['ids']) - $checked;
        $message = ($checked === 1 ? '1 payment checked' : "{$checked} payments checked")
            .($paid ? ", {$paid} found paid." : ', no new money found.')
            .($skipped ? " {$skipped} skipped (already settled, or the gateway didn't answer)." : '');

        return response()->json(['message' => $message, 'affected' => $checked, 'skipped' => $skipped, 'problems' => array_values(array_unique($problems))]);
    }

    /** POST …/{checkout}/resolve { outcome: applied|refunded|other, invoice_number?, note? } */
    public function resolve(Request $request, PaymentCheckout $checkout): JsonResponse
    {
        $data = $request->validate([
            'outcome' => ['required', Rule::in(array_keys(PaymentCheckout::RESOLUTIONS))],
            'invoice_number' => ['nullable', 'required_if:outcome,applied', 'string', 'max:40'],
            'note' => ['nullable', 'required_unless:outcome,applied', 'string', 'max:255'],
        ], [
            'invoice_number.required_if' => 'Please enter the invoice number to apply the money to.',
            'note.required_unless' => 'Please add a short note saying what was done with the money.',
        ]);

        $checkout = $this->payments->resolve($checkout, $data['outcome'], $data['invoice_number'] ?? null, $data['note'] ?? null, $request->user());
        $message = $data['outcome'] === 'applied' ? 'Applied to the invoice, and its receipt is ready.' : 'Marked as resolved.';

        return response()->json(['message' => $message, 'data' => new CheckoutResource($checkout->load(['invoice.customer', 'user', 'payment.invoice', 'resolver']))]);
    }
}
