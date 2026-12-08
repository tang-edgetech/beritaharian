<?php

namespace App\Services\Payments;

use App\Exceptions\FriendlyException;
use App\Models\Billing\Invoice;
use App\Models\Billing\Payment;
use App\Models\Billing\PaymentCheckout;
use App\Models\User;
use App\Services\Billing\BillingService;
use App\Services\SettingService;
use Carbon\Carbon;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * "Pay online" for invoices: FPX online banking, cards, DuitNow QR and e-wallets through Billplz, and PayPal.
 * A checkout is opened with the gateway; the payment (with its receipt) is recorded only once the gateway
 * confirms the money, and confirming the same checkout twice (callback and return both arrive) does nothing.
 */
class OnlinePayments
{
    /** method => [gateway, label shown to payers] */
    public const METHODS = [
        'fpx' => ['billplz', 'FPX online banking'],
        'card' => ['billplz', 'Credit or debit card'],
        'duitnow_qr' => ['billplz', 'DuitNow QR'],
        'ewallet' => ['billplz', 'E-wallet'],
        'paypal' => ['paypal', 'PayPal'],
    ];

    /** unpaid checkouts older than this are marked expired by the hourly check */
    public const EXPIRE_DAYS = 3;

    /** checkout method => payments.method (the receipt and reports) */
    private const PAYMENT_METHOD = ['fpx' => 'fpx', 'card' => 'card', 'duitnow_qr' => 'duitnow', 'ewallet' => 'ewallet', 'paypal' => 'paypal'];

    public function __construct(
        private SettingService $settings,
        private BillplzClient $billplz,
        private BillplzOptions $billplzOptions,
        private PayPalClient $paypal,
        private BillingService $billing,
    ) {}

    /** Methods turned on in Settings › Payments whose gateway has its keys set. */
    public function enabledMethods(): array
    {
        if (! $this->settings->get('payments', 'online_enabled')) {
            return [];
        }
        $chosen = (array) $this->settings->get('payments', 'methods');

        return array_values(array_filter(array_keys(self::METHODS), fn ($m) => in_array($m, $chosen, true) && $this->gatewayReady(self::METHODS[$m][0])));
    }

    public function gatewayReady(string $gateway): bool
    {
        return match ($gateway) {
            'billplz' => $this->billplz->configured(),
            'paypal' => $this->paypal->configured(),
            default => false,
        };
    }

    /**
     * What the payer can pick, for the invoice page.
     *
     * @return array<int, array{key: string, label: string, gateway: string, choices: ?array, choice_label: ?string}>
     */
    public function options(Invoice $invoice): array
    {
        if (! $this->payable($invoice)) {
            return [];
        }

        return array_values(array_filter(array_map(function (string $method) {
            $choices = match ($method) {
                'fpx' => $this->billplzOptions->banks(),
                'ewallet' => $this->billplzOptions->wallets(),
                default => null,
            };
            if ($method === 'fpx' && ! $choices) {
                return null; // Billplz did not answer with any banks: hide FPX rather than offer an empty list
            }

            return [
                'key' => $method,
                'label' => __(self::METHODS[$method][1]),
                'gateway' => self::METHODS[$method][0],
                'choices' => $choices,
                'choice_label' => match ($method) {
                    'fpx' => __('Your bank'),
                    'ewallet' => __('Your e-wallet'),
                    default => null,
                },
            ];
        }, $this->enabledMethods())));
    }

    /** Opens a checkout for the whole balance and returns the gateway page to send the payer to. */
    public function start(Invoice $invoice, User $payer, string $method, ?string $choice, string $returnPath): string
    {
        if (! in_array($method, $this->enabledMethods(), true)) {
            throw new FriendlyException('That way of paying is not available just now. Please choose another.', 'PAYMENT_METHOD_UNAVAILABLE');
        }
        if (! $this->payable($invoice)) {
            throw new FriendlyException('This invoice has nothing left to pay online.', 'INVOICE_NOT_PAYABLE');
        }
        if ($method === 'fpx' && ! collect($this->billplzOptions->banks())->contains('value', $choice)) {
            throw new FriendlyException('Please choose your bank.', 'VALIDATION_FAILED');
        }
        if ($method === 'ewallet' && ! array_key_exists((string) $choice, BillplzOptions::WALLETS)) {
            throw new FriendlyException('Please choose your e-wallet.', 'VALIDATION_FAILED');
        }

        $gateway = self::METHODS[$method][0];
        $code = $gateway === 'billplz' ? $this->billplzOptions->codeFor($method, $choice) : null;
        $checkout = PaymentCheckout::create([
            'invoice_id' => $invoice->id,
            'user_id' => $payer->id,
            'driver' => $gateway,
            'method' => $method,
            'option_code' => $code ?? ($method === 'ewallet' ? $choice : null),
            'amount_sen' => $invoice->balanceSen(),
            'status' => PaymentCheckout::OPEN,
            'return_path' => $returnPath,
        ]);

        $description = __('Invoice :number', ['number' => $invoice->number]);
        try {
            if ($gateway === 'billplz') {
                $bill = $this->billplz->createBill([
                    'email' => $invoice->customer?->email ?: $payer->email,
                    'mobile' => $payer->phone,
                    'name' => $invoice->customer?->name ?: $payer->name,
                    'amount_sen' => $checkout->amount_sen,
                    'description' => $description.' · '.$this->settings->get('company', 'business_name'),
                    'reference' => $invoice->number,
                    'callback_url' => route('payments.billplz.callback'),
                    'redirect_url' => route('payments.billplz.return', $checkout),
                ], $code);
                $checkout->forceFill(['gateway_ref' => $bill['id']])->save();

                return $bill['url'];
            }

            $order = $this->paypal->createOrder([
                'request_id' => $checkout->ulid,
                'reference' => $invoice->number,
                'description' => $description,
                'brand' => (string) $this->settings->get('company', 'business_name'),
                'amount_sen' => $checkout->amount_sen,
                'return_url' => route('payments.paypal.return', $checkout),
                'cancel_url' => route('payments.paypal.cancel', $checkout),
            ]);
            $checkout->forceFill(['gateway_ref' => $order['id']])->save();

            return $order['approve_url'];
        } catch (FriendlyException $e) {
            $checkout->forceFill(['status' => PaymentCheckout::FAILED, 'note' => 'Could not open the checkout with the gateway.'])->save();
            throw $e;
        }
    }

    /**
     * The gateway confirmed the money. Records the payment and its receipt once; later calls for the same
     * checkout do nothing. Money that can't be applied (the invoice was voided meanwhile) is kept for review.
     */
    public function markPaid(PaymentCheckout $checkout, int $amountSen, ?string $transaction, ?CarbonInterface $paidAt = null): PaymentCheckout
    {
        return DB::transaction(function () use ($checkout, $amountSen, $transaction, $paidAt) {
            $checkout = PaymentCheckout::whereKey($checkout->id)->lockForUpdate()->firstOrFail();
            if (in_array($checkout->status, [PaymentCheckout::PAID, PaymentCheckout::REVIEW, PaymentCheckout::RESOLVED], true)) {
                return $checkout;
            }

            $paidAt ??= now();
            $checkout->forceFill(['gateway_txn' => $transaction, 'paid_at' => $paidAt, 'paid_sen' => $amountSen]);
            try {
                $payment = $this->billing->recordPayment($checkout->invoice, [
                    'kind' => Payment::KIND_PAYMENT,
                    'method' => self::PAYMENT_METHOD[$checkout->method] ?? 'other',
                    'reference' => $transaction ?: $checkout->gateway_ref,
                    'amount' => $amountSen / 100,
                    'paid_on' => $paidAt->copy()->timezone('Asia/Kuala_Lumpur')->toDateString(),
                    'notes' => __('Paid online through :gateway (:method).', ['gateway' => $checkout->driver === 'paypal' ? 'PayPal' : 'Billplz', 'method' => __(self::METHODS[$checkout->method][1] ?? $checkout->method)]),
                ], null, true, received: true);
                $payment->forceFill(['driver' => $checkout->driver, 'gateway_ref' => $checkout->gateway_ref, 'submitted_by' => $checkout->user_id])->save();
                $checkout->forceFill(['status' => PaymentCheckout::PAID, 'payment_id' => $payment->id])->save();
            } catch (FriendlyException $e) {
                Log::warning('Online payment received but not applied to the invoice', ['checkout' => $checkout->ulid, 'reason' => $e->getMessage()]);
                $checkout->forceFill(['status' => PaymentCheckout::REVIEW, 'note' => mb_substr($e->getMessage(), 0, 255)])->save();
            }

            return $checkout;
        });
    }

    public function markUnpaid(PaymentCheckout $checkout, string $status, ?string $note = null): void
    {
        PaymentCheckout::whereKey($checkout->id)->where('status', PaymentCheckout::OPEN)->update(['status' => $status, 'note' => $note, 'updated_at' => now()]);
    }

    /**
     * Ask the gateway what happened to a checkout that isn't paid here: a Billplz callback may have been missed,
     * or the payer approved at PayPal and closed the window before coming back. Money found is recorded as usual.
     * With $expireStale (the hourly job), an unpaid checkout older than EXPIRE_DAYS is marked expired.
     *
     * @throws FriendlyException when the gateway can't be reached or its keys are gone (only worth telling staff)
     */
    public function recheck(PaymentCheckout $checkout, bool $expireStale = false): PaymentCheckout
    {
        if (! $checkout->canRecheck()) {
            return $checkout;
        }
        if (! $this->gatewayReady($checkout->driver)) {
            throw new FriendlyException('The keys for this gateway are not set, so it can\'t be asked just now. Add them in Settings › Payments.', 'GATEWAY_NOT_READY');
        }
        $checkout->forceFill(['checked_at' => now()])->save();

        if ($checkout->driver === 'billplz') {
            $bill = $this->billplz->getBill($checkout->gateway_ref);
            if ($bill === null) {
                throw new FriendlyException('Billplz did not answer. Please try again in a few minutes.', 'GATEWAY_UNREACHABLE');
            }
            if (($bill['paid'] ?? false) === true || ($bill['state'] ?? null) === 'paid') {
                $amount = (int) ($bill['paid_amount'] ?? 0) > 0 ? (int) $bill['paid_amount'] : $checkout->amount_sen;

                return $this->markPaid($checkout, $amount, null, $this->parseTime($bill['paid_at'] ?? null));
            }
            if (($bill['state'] ?? null) === 'deleted') {
                return $this->setUnpaid($checkout, PaymentCheckout::CANCELLED, 'Bill deleted at Billplz.');
            }
        } elseif ($checkout->driver === 'paypal' && $checkout->status !== PaymentCheckout::CANCELLED) {
            // capturing an order the payer never approved simply fails; one they approved is taken now
            try {
                $capture = $this->paypal->capture($checkout->gateway_ref);
            } catch (\Throwable $e) {
                Log::warning('PayPal re-check failed', ['checkout' => $checkout->ulid, 'error' => $e->getMessage()]);
                throw new FriendlyException('PayPal did not answer. Please try again in a few minutes.', 'GATEWAY_UNREACHABLE');
            }
            if ($capture && $capture['currency'] === config('payments.paypal.currency')) {
                return $this->markPaid($checkout, $capture['amount_sen'], $capture['id']);
            }
        }

        if ($expireStale && in_array($checkout->status, [PaymentCheckout::OPEN, PaymentCheckout::FAILED], true) && $checkout->created_at->lt(now()->subDays(self::EXPIRE_DAYS))) {
            return $this->setUnpaid($checkout, PaymentCheckout::EXPIRED, 'No payment arrived within '.self::EXPIRE_DAYS.' days.');
        }

        return $checkout->fresh();
    }

    /**
     * The hourly sweep: asks the gateways about unpaid checkouts that are at least 15 minutes old and haven't been
     * asked in the last 50 minutes. Returns how many turned out to be paid (or need review).
     */
    public function reconcile(int $limit = 100): int
    {
        $found = 0;
        $due = PaymentCheckout::query()
            ->whereIn('status', [PaymentCheckout::OPEN, PaymentCheckout::FAILED])
            ->whereNotNull('gateway_ref')
            ->where('created_at', '<=', now()->subMinutes(15))
            ->where(fn ($q) => $q->whereNull('checked_at')->orWhere('checked_at', '<=', now()->subMinutes(50)))
            ->orderBy('id')
            ->limit($limit)
            ->get();

        foreach ($due as $checkout) {
            if (! $this->gatewayReady($checkout->driver)) {
                continue;
            }
            try {
                $after = $this->recheck($checkout, expireStale: true);
                $found += in_array($after->status, [PaymentCheckout::PAID, PaymentCheckout::REVIEW], true) ? 1 : 0;
            } catch (FriendlyException) {
                // gateway down: try again next hour
            } catch (\Throwable $e) {
                report($e);
            }
        }
        if ($found) {
            Log::info('Online payments found by the hourly check', ['count' => $found]);
        }

        return $found;
    }

    /**
     * Staff settle money that arrived but couldn't be applied (status REVIEW).
     * applied: recorded on another open invoice of the same customer, with its receipt.
     * refunded / other: nothing recorded here; the note says what was done.
     */
    public function resolve(PaymentCheckout $checkout, string $outcome, ?string $invoiceNumber, ?string $note, User $staff): PaymentCheckout
    {
        return DB::transaction(function () use ($checkout, $outcome, $invoiceNumber, $note, $staff) {
            $checkout = PaymentCheckout::whereKey($checkout->id)->lockForUpdate()->firstOrFail();
            if ($checkout->status !== PaymentCheckout::REVIEW) {
                throw new FriendlyException('This payment no longer needs review.', 'CHECKOUT_NOT_IN_REVIEW');
            }

            $paymentId = null;
            if ($outcome === 'applied') {
                $target = Invoice::where('number', trim((string) $invoiceNumber))->first();
                if (! $target) {
                    throw new FriendlyException('We couldn\'t find that invoice number.', 'VALIDATION_FAILED');
                }
                if ($target->customer_id !== $checkout->invoice->customer_id) {
                    throw new FriendlyException('That invoice is for a different customer. Choose one of the same customer\'s invoices.', 'VALIDATION_FAILED');
                }
                if (! in_array($target->status, Invoice::OPEN, true)) {
                    throw new FriendlyException('That invoice is not open for payment. Choose an issued, unpaid invoice.', 'VALIDATION_FAILED');
                }
                $payment = $this->billing->recordPayment($target, [
                    'kind' => Payment::KIND_PAYMENT,
                    'method' => self::PAYMENT_METHOD[$checkout->method] ?? 'other',
                    'reference' => $checkout->gateway_txn ?: $checkout->gateway_ref,
                    'amount' => ($checkout->paid_sen ?? $checkout->amount_sen) / 100,
                    'paid_on' => ($checkout->paid_at ?? now())->copy()->timezone('Asia/Kuala_Lumpur')->toDateString(),
                    'notes' => trim('Paid online for '.$checkout->invoice->number.', moved here by staff. '.($note ?? '')),
                ], $staff, true, received: true);
                $payment->forceFill(['driver' => $checkout->driver, 'gateway_ref' => $checkout->gateway_ref, 'submitted_by' => $checkout->user_id])->save();
                $paymentId = $payment->id;
            } elseif (! trim((string) $note)) {
                throw new FriendlyException('Please add a short note saying what was done with the money.', 'VALIDATION_FAILED');
            }

            $checkout->forceFill([
                'status' => PaymentCheckout::RESOLVED,
                'resolution' => $outcome,
                'resolved_by' => $staff->id,
                'resolved_at' => now(),
                'payment_id' => $paymentId,
                'note' => $note ? mb_substr(trim($note), 0, 255) : $checkout->note,
            ])->save();

            return $checkout;
        });
    }

    /** Unpaid outcome for a checkout that isn't paid, whatever unpaid state it was in. */
    private function setUnpaid(PaymentCheckout $checkout, string $status, string $note): PaymentCheckout
    {
        PaymentCheckout::whereKey($checkout->id)->whereIn('status', [PaymentCheckout::OPEN, PaymentCheckout::FAILED, PaymentCheckout::EXPIRED, PaymentCheckout::CANCELLED])
            ->update(['status' => $status, 'note' => $note, 'updated_at' => now()]);

        return $checkout->fresh();
    }

    private function parseTime(?string $value): ?CarbonInterface
    {
        try {
            return $value ? Carbon::parse($value) : null;
        } catch (\Throwable) {
            return null;
        }
    }

    /** The public-site address to send the payer back to, with the outcome. */
    public function returnUrl(PaymentCheckout $checkout, string $outcome): string
    {
        $path = '/'.ltrim($checkout->return_path, '/');

        return rtrim((string) config('services.web.url'), '/').$path.(str_contains($path, '?') ? '&' : '?').'payment='.$outcome;
    }

    private function payable(Invoice $invoice): bool
    {
        return in_array($invoice->status, Invoice::OPEN, true)
            && $invoice->balanceSen() > 0
            && ! $invoice->payments()->where('status', Payment::PENDING)->exists();
    }
}
