<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Billing\PaymentCheckout;
use App\Services\Payments\BillplzClient;
use App\Services\Payments\OnlinePayments;
use App\Services\Payments\PayPalClient;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Where the payment gateways come back to. No sign-in: each request proves itself (Billplz with its
 * x_signature, PayPal by being captured from our side with our own keys), and every outcome is idempotent.
 */
class PaymentGatewayController extends Controller
{
    public function __construct(private OnlinePayments $payments) {}

    /** POST payments/billplz/callback: Billplz's server tells us a bill's result. Always answered quickly with 200 when genuine. */
    public function billplzCallback(Request $request, BillplzClient $billplz): Response
    {
        $data = $request->post();
        if (! $billplz->validSignature($data)) {
            Log::warning('Billplz callback with a bad signature ignored', ['id' => $data['id'] ?? null, 'ip' => $request->ip()]);

            return response('Invalid signature', 403);
        }

        $checkout = PaymentCheckout::where('driver', 'billplz')->where('gateway_ref', (string) ($data['id'] ?? ''))->first();
        if (! $checkout) {
            return response('OK'); // not one of ours (or already removed): nothing to do, and no retries wanted
        }

        if (($data['paid'] ?? null) === 'true' || ($data['state'] ?? null) === 'paid') {
            $amount = isset($data['paid_amount']) && (int) $data['paid_amount'] > 0 ? (int) $data['paid_amount'] : $checkout->amount_sen;
            $this->payments->markPaid($checkout, $amount, $data['transaction_id'] ?? null, $this->paidAt($data['paid_at'] ?? null));
        } elseif (($data['state'] ?? null) === 'deleted') {
            $this->payments->markUnpaid($checkout, PaymentCheckout::CANCELLED, 'Bill deleted at Billplz.');
        }

        return response('OK');
    }

    /** GET payments/billplz/return/{checkout}: the payer's browser comes back from Billplz. */
    public function billplzReturn(Request $request, PaymentCheckout $checkout, BillplzClient $billplz): RedirectResponse
    {
        $data = (array) $request->query('billplz', []);
        if ($checkout->driver !== 'billplz' || ($data['id'] ?? null) !== $checkout->gateway_ref || ! $billplz->validSignature($data, 'billplz')) {
            return redirect()->away($this->payments->returnUrl($checkout, $checkout->fresh()->status === PaymentCheckout::PAID ? 'paid' : 'pending'));
        }

        if (($data['paid'] ?? null) === 'true') {
            $checkout = $this->payments->markPaid($checkout, $checkout->amount_sen, $data['transaction_id'] ?? null, $this->paidAt($data['paid_at'] ?? null));

            return redirect()->away($this->payments->returnUrl($checkout, $checkout->status === PaymentCheckout::PAID ? 'paid' : 'review'));
        }

        // not paid: the payer cancelled or the bank declined; the bill stays open at Billplz, so a late success still arrives by callback
        $this->payments->markUnpaid($checkout, PaymentCheckout::FAILED, 'Not paid when the payer came back.');

        return redirect()->away($this->payments->returnUrl($checkout, 'failed'));
    }

    /** GET payments/paypal/return/{checkout}?token={order}: the payer approved at PayPal; take the money now. */
    public function paypalReturn(Request $request, PaymentCheckout $checkout, PayPalClient $paypal): RedirectResponse
    {
        if ($checkout->driver !== 'paypal' || $request->query('token') !== $checkout->gateway_ref) {
            return redirect()->away($this->payments->returnUrl($checkout, 'failed'));
        }
        if ($checkout->status === PaymentCheckout::PAID) {
            return redirect()->away($this->payments->returnUrl($checkout, 'paid'));
        }

        try {
            $capture = $paypal->capture($checkout->gateway_ref);
        } catch (Throwable $e) {
            Log::warning('PayPal capture error', ['checkout' => $checkout->ulid, 'error' => $e->getMessage()]);
            $capture = null;
        }

        if (! $capture || $capture['currency'] !== config('payments.paypal.currency')) {
            $this->payments->markUnpaid($checkout, PaymentCheckout::FAILED, 'PayPal did not complete the payment.');

            return redirect()->away($this->payments->returnUrl($checkout, 'failed'));
        }

        $checkout = $this->payments->markPaid($checkout, $capture['amount_sen'], $capture['id']);

        return redirect()->away($this->payments->returnUrl($checkout, $checkout->status === PaymentCheckout::PAID ? 'paid' : 'review'));
    }

    /** GET payments/paypal/cancel/{checkout}: the payer backed out at PayPal. */
    public function paypalCancel(PaymentCheckout $checkout): RedirectResponse
    {
        $this->payments->markUnpaid($checkout, PaymentCheckout::CANCELLED, 'Cancelled at PayPal.');

        return redirect()->away($this->payments->returnUrl($checkout, 'cancelled'));
    }

    private function paidAt(?string $value): ?Carbon
    {
        try {
            return $value ? Carbon::parse($value) : null;
        } catch (Throwable) {
            return null;
        }
    }
}
