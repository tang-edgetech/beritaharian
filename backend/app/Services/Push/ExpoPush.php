<?php

namespace App\Services\Push;

use App\Models\Push\PushDevice;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Sends push notifications through Expo's push service (works for both iPhone and Android).
 * Tokens that Expo reports as no longer registered are removed.
 */
class ExpoPush
{
    public const URL = 'https://exp.host/--/api/v2/push/send';

    /** @param  list<string>  $tokens */
    public function send(array $tokens, string $title, string $body, array $data = []): int
    {
        if (! config('services.expo.push_enabled') || ! $tokens) {
            return 0;
        }
        $sent = 0;
        foreach (array_chunk(array_values(array_unique($tokens)), 100) as $chunk) {
            $messages = array_map(fn ($t) => ['to' => $t, 'title' => $title, 'body' => $body, 'data' => $data, 'sound' => 'default'], $chunk);
            $request = Http::acceptJson()->timeout(15);
            if ($key = config('services.expo.access_token')) {
                $request = $request->withToken($key);
            }
            $response = $request->post(self::URL, $messages);
            if (! $response->successful()) {
                Log::warning('Expo push failed', ['status' => $response->status()]);

                continue;
            }
            foreach ((array) $response->json('data') as $i => $ticket) {
                if (($ticket['status'] ?? null) === 'ok') {
                    $sent++;
                } elseif (($ticket['details']['error'] ?? null) === 'DeviceNotRegistered' && isset($chunk[$i])) {
                    PushDevice::where('token', $chunk[$i])->delete();
                }
            }
        }

        return $sent;
    }
}
