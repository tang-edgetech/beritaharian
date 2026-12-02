<?php

namespace App\Services\Payments;

use App\Exceptions\FriendlyException;
use App\Models\Billing\Invoice;
use App\Models\Billing\Payment;
use App\Models\Billing\PaymentCheckout;
use App\Models\User;
use App\Services\Billing\BillingService;
use App\Services\SettingService;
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
            if (in_array($checkout->status, [PaymentCheckout::PAID, PaymentCheckout::REVIEW], true)) {
                return $checkout;
            }

            $paidAt ??= now();
            $checkout->forceFill(['gateway_txn' => $transaction, 'paid_at' => $paidAt]);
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
