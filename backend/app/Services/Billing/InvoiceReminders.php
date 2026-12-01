<?php

namespace App\Services\Billing;

use App\Models\Billing\Invoice;
use App\Notifications\InvoiceIssuedNotification;
use App\Services\SettingService;
use Illuminate\Support\Facades\Notification;
use Throwable;

/**
 * Daily: a friendly email for invoices that are a few days past due (Settings › Billing),
 * repeated at most once a week, with the PDF and how to pay attached.
 */
class InvoiceReminders
{
    public function __construct(private SettingService $settings) {}

    public function send(): int
    {
        if (! $this->settings->get('billing', 'send_reminders', true)) {
            return 0;
        }
        $after = (int) $this->settings->get('billing', 'reminder_days', 3);
        $sent = 0;

        Invoice::with(['customer', 'lines'])
            ->whereIn('status', Invoice::OPEN)
            ->whereDate('due_date', '<=', today()->subDays($after))
            ->where(fn ($q) => $q->whereNull('reminded_at')->orWhere('reminded_at', '<=', now()->subDays(7)))
            ->whereHas('customer', fn ($q) => $q->whereNotNull('email'))
            ->each(function (Invoice $invoice) use (&$sent) {
                try {
                    Notification::route('mail', $invoice->customer->email)->notify((new InvoiceIssuedNotification($invoice, reminder: true))->locale(InvoiceIssuedNotification::localeFor($invoice)));
                    $invoice->forceFill(['reminded_at' => now()])->saveQuietly();
                    $sent++;
                } catch (Throwable $e) {
                    report($e);
                }
            });

        return $sent;
    }
}
