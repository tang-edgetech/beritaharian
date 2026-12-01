<?php

namespace App\Jobs;

use App\Models\Push\PushDevice;
use App\Services\Push\ExpoPush;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/** Push to a set of devices in the background: breaking news to everyone who opted in, or one reader's phones. */
class SendPush implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /** @param  'breaking_news'|'report_updates'  $topic */
    public function __construct(public string $topic, public string $title, public string $body, public array $data = [], public ?int $userId = null) {}

    public function handle(ExpoPush $push): void
    {
        PushDevice::query()
            ->where($this->topic, true)
            ->when($this->userId, fn ($q) => $q->where('user_id', $this->userId))
            ->select(['id', 'token'])
            ->chunkById(500, fn ($devices) => $push->send($devices->pluck('token')->all(), $this->title, $this->body, $this->data));
    }
}
