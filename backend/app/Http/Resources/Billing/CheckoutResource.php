<?php

namespace App\Http\Resources\Billing;

use App\Models\Billing\PaymentCheckout;
use App\Services\Payments\OnlinePayments;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** One "Pay online" attempt, for Finance › Online Payments. @mixin PaymentCheckout */
class CheckoutResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->ulid,
            'status' => $this->status,
            'status_label' => PaymentCheckout::STATUS_LABELS[$this->status] ?? ucfirst($this->status),
            'gateway' => $this->driver,
            'gateway_label' => $this->driver === 'paypal' ? 'PayPal' : 'Billplz',
            'method' => $this->method,
            'method_label' => OnlinePayments::METHODS[$this->method][1] ?? $this->method,
            'option_code' => $this->option_code,
            'amount_sen' => $this->amount_sen,
            'paid_sen' => $this->paid_sen,
            'gateway_ref' => $this->gateway_ref,
            'gateway_txn' => $this->gateway_txn,
            'note' => $this->note,
            'can_recheck' => $this->canRecheck(),
            'resolution' => $this->resolution,
            'resolution_label' => $this->resolution ? (PaymentCheckout::RESOLUTIONS[$this->resolution] ?? $this->resolution) : null,
            'resolved_by' => $this->whenLoaded('resolver', fn () => $this->resolver?->name),
            'resolved_at' => $this->resolved_at?->toIso8601String(),
            'paid_at' => $this->paid_at?->toIso8601String(),
            'checked_at' => $this->checked_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
            'invoice' => $this->whenLoaded('invoice', fn () => $this->invoice ? [
                'id' => $this->invoice->ulid,
                'number' => $this->invoice->number,
                'status' => $this->invoice->status,
                'customer' => $this->invoice->customer ? ['id' => $this->invoice->customer->ulid, 'name' => $this->invoice->customer->name] : null,
            ] : null),
            'payer' => $this->whenLoaded('user', fn () => $this->user ? ['name' => $this->user->name, 'email' => $this->user->email] : null),
            'payment' => $this->whenLoaded('payment', fn () => $this->payment ? [
                'id' => $this->payment->ulid,
                'receipt_number' => $this->payment->receipt_number,
                'status' => $this->payment->status,
                'invoice_number' => $this->payment->invoice?->number,
            ] : null),
        ];
    }
}
