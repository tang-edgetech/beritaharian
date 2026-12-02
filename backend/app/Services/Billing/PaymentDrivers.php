<?php

namespace App\Services\Billing;

use App\Models\Billing\Invoice;
use App\Services\Billing\Drivers\ManualBankTransfer;
use App\Services\Billing\Drivers\PaymentDriver;
use App\Services\Payments\OnlinePayments;

/** The payment options offered on invoices. Add a gateway by adding its driver class here. */
class PaymentDrivers
{
    /** @var class-string<PaymentDriver>[] */
    private const DRIVERS = [ManualBankTransfer::class];

    /** @return PaymentDriver[] */
    public function available(): array
    {
        return array_values(array_filter(array_map(fn ($class) => app($class), self::DRIVERS), fn (PaymentDriver $d) => $d->available()));
    }

    /** @return array<int, array<string, mixed>> */
    public function options(Invoice $invoice): array
    {
        return array_map(fn (PaymentDriver $d) => $d->details($invoice), $this->available() ?: [app(ManualBankTransfer::class)]);
    }

    /** @return string[] */
    public function instructions(Invoice $invoice): array
    {
        $drivers = $this->available() ?: [app(ManualBankTransfer::class)];

        $lines = array_merge(...array_map(fn (PaymentDriver $d) => $d->instructions($invoice), $drivers));
        if (app(OnlinePayments::class)->enabledMethods()) {
            $lines[] = __('Or pay online from the invoice page: FPX online banking, card, DuitNow QR, e-wallet or PayPal, depending on what is offered there.');
        }

        return $lines;
    }
}
