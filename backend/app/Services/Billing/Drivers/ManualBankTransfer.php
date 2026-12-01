<?php

namespace App\Services\Billing\Drivers;

use App\Models\Billing\Invoice;
use App\Services\SettingService;
use App\Support\Money;

/**
 * Pay by bank transfer or DuitNow to the company account in Settings › Company, quoting the
 * invoice number, then upload the bank slip. Finance checks the slip and confirms the payment.
 */
class ManualBankTransfer implements PaymentDriver
{
    public function __construct(private SettingService $settings) {}

    public function key(): string
    {
        return 'manual';
    }

    public function label(): string
    {
        return __('Bank transfer or DuitNow');
    }

    public function available(): bool
    {
        return (bool) $this->settings->get('company', 'bank_account_no');
    }

    public function instructions(Invoice $invoice): array
    {
        $d = $this->details($invoice);
        if (! $d['account_no']) {
            return [__('We will send you our bank details shortly.')];
        }

        return [
            __('Pay :amount by bank transfer or DuitNow to :name, :bank, account :account.', ['amount' => $d['amount'], 'name' => $d['account_name'], 'bank' => $d['bank'], 'account' => $d['account_no']]),
            __('Please use :reference as the payment reference, then upload your bank slip.', ['reference' => $d['reference']]),
        ];
    }

    public function details(Invoice $invoice): array
    {
        return [
            'driver' => $this->key(),
            'label' => $this->label(),
            'bank' => $this->settings->get('company', 'bank_name'),
            'account_name' => $this->settings->get('company', 'bank_account_name') ?: $this->settings->get('company', 'business_name'),
            'account_no' => $this->settings->get('company', 'bank_account_no'),
            'reference' => $invoice->number,
            'amount' => Money::format(max(0, $invoice->balanceSen())),
            'needs_slip' => true,
        ];
    }
}
