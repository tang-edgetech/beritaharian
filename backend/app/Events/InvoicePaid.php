<?php

namespace App\Events;

use App\Models\Billing\Invoice;
use Illuminate\Foundation\Events\Dispatchable;

/** An invoice has just become fully paid. */
class InvoicePaid
{
    use Dispatchable;

    public function __construct(public readonly Invoice $invoice) {}
}
