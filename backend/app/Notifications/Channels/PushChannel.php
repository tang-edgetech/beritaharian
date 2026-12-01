<?php

namespace App\Notifications\Channels;

use App\Jobs\SendPush;
use Illuminate\Notifications\Notification;

/** Notification channel "push": the notification's toPush() returns { title, body, data }, sent to the reader's phones. */
class PushChannel
{
    public function send(object $notifiable, Notification $notification): void
    {
        if (! method_exists($notification, 'toPush') || ! isset($notifiable->id)) {
            return;
        }
        ['title' => $title, 'body' => $body, 'data' => $data] = $notification->toPush($notifiable);
        SendPush::dispatch('report_updates', $title, $body, $data, $notifiable->id);
    }
}
