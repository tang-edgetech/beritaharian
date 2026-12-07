<?php

namespace App\Notifications;

use App\Models\Billing\Invoice;
use App\Services\Billing\DocumentService;
use App\Services\Billing\PaymentDrivers;
use App\Support\Money;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * The invoice as a PDF attachment, with how to pay. Also used for overdue reminders.
 * The email follows the language the callers set with ->locale() (the customer's account language); the PDF stays in English.
 */
class InvoiceIssuedNotification extends Notification
{
    use Queueable;

    public function __construct(public readonly Invoice $invoice, public readonly bool $reminder = false) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    /** The language for this invoice's emails: the linked account's choice when it isn't the default, or the language in use right now. */
    public static function localeFor(Invoice $invoice): string
    {
        $saved = $invoice->customer?->user?->profile?->preferred_locale;

        return in_array($saved, config('app.locales'), true) && $saved !== config('app.fallback_locale') ? $saved : app()->getLocale();
    }

    public function toMail(object $notifiable): MailMessage
    {
        $invoice = $this->invoice->loadMissing(['lines', 'customer']);
        $company = $invoice->seller['name'] ?? config('app.name');
        $balance = Money::format($invoice->balanceSen());
        $due = $invoice->due_date?->translatedFormat(app()->getLocale() === 'zh' ? 'Y年n月j日' : 'j M Y'); // Chinese dates read 2026年12月5日
        $pdf = app(DocumentService::class)->invoice($invoice)->output();
        $number = $invoice->number;

        $mail = (new MailMessage)
            ->subject($this->reminder
                ? __('Reminder: invoice :number from :company is overdue', ['number' => $number, 'company' => $company])
                : __('Invoice :number from :company', ['number' => $number, 'company' => $company]))
            ->greeting(__('Hello :name,', ['name' => $invoice->customer?->contact_person ?: $invoice->customer?->name]))
            ->line($this->reminder
                ? __('Invoice :number was due on :date and :amount is still open.', ['number' => $number, 'date' => $due, 'amount' => $balance])
                : __('Your invoice :number for :amount is attached. Please pay by :date.', ['number' => $number, 'amount' => $balance, 'date' => $due]));

        foreach (app(PaymentDrivers::class)->instructions($invoice) as $line) {
            $mail->line($line);
        }
        if ($invoice->customer?->business_id) {
            $base = rtrim((string) config('services.web.url'), '/').(app()->getLocale() === 'en' ? '' : '/'.app()->getLocale());
            $mail->action(__('Pay or upload your bank slip'), $base."/my-business/{$invoice->customer->business?->ulid}/invoices/{$number}");
        }

        return $mail
            ->line(__('If you have already paid, thank you, and please ignore this email.'))
            ->attachData($pdf, "{$number}.pdf", ['mime' => 'application/pdf']);
    }
}
