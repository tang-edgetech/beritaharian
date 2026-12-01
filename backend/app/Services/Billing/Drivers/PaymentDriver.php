<?php

namespace App\Services\Billing\Drivers;

use App\Models\Billing\Invoice;

/**
 * One way of paying an invoice. Manual bank transfer is the first; gateways (FPX, cards,
 * Touch 'n Go eWallet, GrabPay through Billplz, ToyyibPay, Stripe or Fiuu) are added later as
 * more drivers, so invoices, plans and promotions never change.
 */
interface PaymentDriver
{
    /** Short key stored on payments.driver, e.g. "manual". */
    public function key(): string;

    /** Shown to the payer, e.g. "Bank transfer or DuitNow". */
    public function label(): string;

    /** Can this driver take payments right now (details filled in, keys set)? */
    public function available(): bool;

    /** @return string[] plain lines telling the payer what to do */
    public function instructions(Invoice $invoice): array;

    /**
     * Details the front end needs to show the payment option.
     *
     * @return array<string, mixed>
     */
    public function details(Invoice $invoice): array;
}
