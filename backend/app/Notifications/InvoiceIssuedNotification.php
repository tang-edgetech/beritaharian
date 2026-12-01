<?php

namespace App\Notifications;

use App\Models\Billing\Invoice;
use App\Services\Billing\DocumentService;
use App\Services\Billing\PaymentDrivers;
use App\Support\Money;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** The invoice as a PDF attachment, with how to pay. Also used for overdue reminders. */
class InvoiceIssuedNotification extends Notification
{
    use Queueable;

    public function __construct(public readonly Invoice $invoice, public readonly bool $reminder = false) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $invoice = $this->invoice->loadMissing(['lines', 'customer']);
        $company = $invoice->seller['name'] ?? config('app.name');
        $balance = Money::format($invoice->balanceSen());
        $pdf = app(DocumentService::class)->invoice($invoice)->output();

        $mail = (new MailMessage)
            ->subject($this->reminder
                ? "Reminder: invoice {$invoice->number} from {$company} is overdue"
                : "Invoice {$invoice->number} from {$company}")
            ->greeting('Hello '.($invoice->customer?->contact_person ?: $invoice->customer?->name).',')
            ->line($this->reminder
                ? "Invoice {$invoice->number} was due on {$invoice->due_date?->format('j M Y')} and {$balance} is still open."
                : "Your invoice {$invoice->number} for {$balance} is attached. Please pay by {$invoice->due_date?->format('j M Y')}.");

        foreach (app(PaymentDrivers::class)->instructions($invoice) as $line) {
            $mail->line($line);
        }
        if ($invoice->customer?->business_id) {
            $mail->action('Pay or upload your bank slip', rtrim((string) config('services.web.url'), '/')."/business/{$invoice->customer->business?->ulid}/invoices/{$invoice->number}");
        }

        return $mail
            ->line('If you have already paid, thank you, and please ignore this email.')
            ->attachData($pdf, "{$invoice->number}.pdf", ['mime' => 'application/pdf']);
    }
}
