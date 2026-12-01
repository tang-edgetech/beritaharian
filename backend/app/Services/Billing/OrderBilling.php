<?php

namespace App\Services\Billing;

use App\Exceptions\FriendlyException;
use App\Models\Billing\Customer;
use App\Models\Billing\Invoice;
use App\Models\Directory\Business;
use App\Models\User;
use App\Notifications\InvoiceIssuedNotification;
use App\Services\SettingService;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Throwable;

/**
 * Turns a plan or promotion order into a normal Phase 4 invoice, so every sale has a running number,
 * a PDF and a receipt like any other. Each line points back at what it bills (billable), which is
 * how a fully paid invoice switches the order on (see ActivatePaidOrders).
 */
class OrderBilling
{
    public function __construct(private BillingService $billing, private SettingService $settings) {}

    /** The billing customer for a business, created from the listing the first time it orders. */
    public function customerFor(Business $business, User $orderer): Customer
    {
        $customer = Customer::where('business_id', $business->id)->first();
        if ($customer) {
            return $customer;
        }
        $location = $business->locations()->orderByDesc('is_primary')->orderBy('position')->first();

        return Customer::create([
            'business_id' => $business->id,
            'user_id' => $orderer->id,
            'name' => $business->displayName(),
            'registration_no' => $business->ssm_number,
            'contact_person' => $orderer->name,
            'email' => $orderer->email,
            'phone' => $business->contacts['phone'] ?? $orderer->phone,
            'address' => $location ? ['line1' => $location->address, 'postcode' => $location->postcode, 'state' => 'Melaka', 'country' => 'Malaysia'] : null,
            'notes' => 'Created automatically from the place listing.',
            'created_by' => $orderer->id,
        ]);
    }

    /**
     * Issue an invoice for an order and email it.
     *
     * @param  array<int, array{description: string, quantity: int|float, unit: string, unit_price_sen: int, discount_sen?: int, billable: Model}>  $lines
     */
    public function invoice(Business $business, User $orderer, User $issuer, array $lines, string $reference): Invoice
    {
        $customer = $this->customerFor($business, $orderer);
        $taxRate = (bool) $this->settings->get('billing', 'tax_enabled') ? (float) $this->settings->get('billing', 'default_tax_rate', 0) : 0;

        $invoice = DB::transaction(function () use ($customer, $issuer, $lines, $reference, $taxRate) {
            $draft = $this->billing->saveDraft(null, [
                'customer' => $customer,
                'reference' => $reference,
                'lines' => array_map(fn ($l) => [
                    'description' => $l['description'],
                    'quantity' => $l['quantity'],
                    'unit' => $l['unit'],
                    'unit_price' => $l['unit_price_sen'] / 100,
                    'discount' => ($l['discount_sen'] ?? 0) / 100,
                    'tax_rate' => $taxRate,
                ], $lines),
            ], $issuer);
            foreach ($draft->lines()->orderBy('position')->get() as $i => $line) {
                $line->billable()->associate($lines[$i]['billable'])->save();
            }

            return $this->billing->issue($draft, $issuer);
        });

        $this->email($invoice);

        return $invoice;
    }

    /** Send the invoice PDF to the customer, if they have an email and the setting is on. */
    public function email(Invoice $invoice, bool $force = false): bool
    {
        $email = $invoice->customer?->email;
        if (! $email || (! $force && ! $this->settings->get('billing', 'email_invoices', true))) {
            return false;
        }
        try {
            Notification::route('mail', $email)->notify((new InvoiceIssuedNotification($invoice))->locale(InvoiceIssuedNotification::localeFor($invoice)));
            $invoice->forceFill(['emailed_at' => now()])->saveQuietly();

            return true;
        } catch (Throwable $e) {
            report($e);
            if ($force) {
                throw new FriendlyException('We couldn’t send the email just now. Please try again in a few minutes.', 'MAIL_FAILED', 503);
            }

            return false;
        }
    }

    /** Void an order's invoice if nothing has been paid on it yet. */
    public function voidUnpaid(?Invoice $invoice, string $reason, User $actor): void
    {
        if ($invoice && in_array($invoice->status, Invoice::OPEN, true) && $invoice->paid_sen === 0 && ! $invoice->payments()->where('status', 'pending')->exists()) {
            $this->billing->void($invoice, $reason, $actor);
        }
    }
}
