<?php

namespace App\Jobs;

use App\Models\Partners\WebhookDelivery;
use App\Services\Partners\Webhooks;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use RuntimeException;
use Throwable;

/** Calls a partner's webhook; retried 6 times over about 6 hours when the partner does not answer 2xx. */
class DeliverWebhook implements ShouldQueue
{
    use Queueable;

    public int $tries = 7;

    public function __construct(public int $deliveryId) {}

    /** @return list<int> seconds between tries */
    public function backoff(): array
    {
        return [60, 300, 900, 1800, 3600, 14400];
    }

    public function handle(Webhooks $webhooks): void
    {
        $delivery = WebhookDelivery::with('webhook.partner')->find($this->deliveryId);
        if (! $delivery || $delivery->status !== WebhookDelivery::PENDING || ! $delivery->webhook?->is_active) {
            return;
        }
        if (! $webhooks->attempt($delivery)) {
            if ($this->attempts() >= $this->tries) {
                $webhooks->giveUp($delivery);

                return;
            }
            throw new RuntimeException("Webhook delivery {$delivery->ulid} was not accepted; it will be tried again.");
        }
    }

    public function failed(?Throwable $e): void
    {
        if ($delivery = WebhookDelivery::with('webhook')->find($this->deliveryId)) {
            if ($delivery->status === WebhookDelivery::PENDING) {
                app(Webhooks::class)->giveUp($delivery);
            }
        }
    }
}
