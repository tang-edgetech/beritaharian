<?php

namespace App\Notifications;

use App\Models\Civic\Incident;
use App\Models\User;
use App\Notifications\Channels\PushChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Tells a reporter that their report moved on: a question from the team, a decision, or the alert going up.
 * Laravel sends it in the reporter's language (User::preferredLocale()); the headline is one of the fixed
 * English texts from IncidentService, translated here through lang/ms.json. The team's own message is sent as written.
 */
class IncidentUpdateNotification extends Notification
{
    use Queueable;

    public function __construct(public readonly Incident $incident, public readonly string $headline, public readonly ?string $body = null) {}

    public function via(object $notifiable): array
    {
        $channels = ['mail'];
        if ($notifiable instanceof User && $notifiable->pushDevices()->where('report_updates', true)->exists()) {
            $channels[] = PushChannel::class;
        }

        return $channels;
    }

    public function toMail(object $notifiable): MailMessage
    {
        $ref = $this->incident->reference_no;
        $headline = __($this->headline);
        $mail = (new MailMessage)
            ->subject(__('Your report :ref: :headline', ['ref' => $ref, 'headline' => $headline]))
            ->greeting(__('Hello :name,', ['name' => $notifiable->name ?? '']))
            ->line("{$headline}.")
            ->line(__('Report: :ref · :title', ['ref' => $ref, 'title' => $this->incident->title]));
        if ($this->body) {
            $mail->line(__('Message from the Cendol Satay team:'))->line($this->body);
        }

        return $mail
            ->action(__('Open your report'), rtrim((string) config('services.web.url'), '/').(app()->getLocale() === 'en' ? '' : '/'.app()->getLocale())."/account/reports/{$ref}")
            ->line(__('Thank you for helping keep Melaka safe.'));
    }

    /** Short version for the phone; tapping it opens the report in the app. */
    public function toPush(object $notifiable): array
    {
        return [
            'title' => __('Your report :ref', ['ref' => $this->incident->reference_no]),
            'body' => __($this->headline).'.',
            'data' => ['type' => 'report', 'ref' => $this->incident->reference_no],
        ];
    }
}
