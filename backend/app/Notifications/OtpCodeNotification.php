<?php

namespace App\Notifications;

use App\Models\OtpCode;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** The 6-digit code by email. Sent in the reader's language: the caller sets ->locale() (see EmailOtpChannel). */
class OtpCodeNotification extends Notification
{
    use Queueable;

    public function __construct(public readonly string $code, public readonly string $purpose) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $app = config('app.name');
        $line = $this->purpose === OtpCode::PURPOSE_RESET_PASSWORD
            ? __('Use this code to reset your password:')
            : __('Use this code to confirm your account:');

        return (new MailMessage)
            ->subject(__('Your :app code: :code', ['app' => $app, 'code' => $this->code]))
            ->line($line)
            ->line("**{$this->code}**")
            ->line(__('It expires in 10 minutes. If you did not ask for it, you can ignore this email.'));
    }
}
