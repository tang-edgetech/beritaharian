<?php

namespace App\Services\Alerts;

use App\Services\SettingService;
use Illuminate\Support\Facades\Http;
use Throwable;

/**
 * Sends short server alerts (deploys, site down, expiry reminders) to the Telegram chats and WhatsApp numbers
 * chosen in Settings › Deploy. Tokens come from .env. The watchdog script will send its own alerts the same way.
 */
class AlertSender
{
    public function __construct(private SettingService $settings) {}

    public function telegramReady(): bool
    {
        return filled(config('services.telegram.bot_token'));
    }

    public function whatsappReady(): bool
    {
        return filled(config('services.whatsapp.token')) && filled(config('services.whatsapp.phone_number_id'));
    }

    /**
     * Sends to every chosen channel and recipient.
     *
     * @return list<array{channel: string, to: string, ok: bool, error: ?string}>
     */
    public function send(string $text): array
    {
        $deploy = $this->settings->group('deploy');
        $channels = $deploy['notify_channels'] ?? [];
        $results = [];

        if (in_array('telegram', $channels, true)) {
            foreach ($deploy['telegram_chat_ids'] ?? [] as $chat) {
                $results[] = $this->attempt('telegram', (string) $chat, fn () => $this->telegram((string) $chat, $text));
            }
        }
        if (in_array('whatsapp', $channels, true)) {
            foreach ($deploy['whatsapp_numbers'] ?? [] as $number) {
                $results[] = $this->attempt('whatsapp', (string) $number, fn () => $this->whatsapp((string) $number, $text));
            }
        }

        return $results;
    }

    private function attempt(string $channel, string $to, callable $send): array
    {
        try {
            $send();

            return ['channel' => $channel, 'to' => $to, 'ok' => true, 'error' => null];
        } catch (Throwable $e) {
            report($e);

            return ['channel' => $channel, 'to' => $to, 'ok' => false, 'error' => $e->getMessage()];
        }
    }

    private function telegram(string $chat, string $text): void
    {
        if (! $this->telegramReady()) {
            throw new \RuntimeException('TELEGRAM_BOT_TOKEN is not set in .env.');
        }

        $response = Http::timeout(10)->asJson()
            ->post('https://api.telegram.org/bot'.config('services.telegram.bot_token').'/sendMessage', [
                'chat_id' => $chat,
                'text' => $text,
                'disable_web_page_preview' => true,
            ]);

        if (! $response->successful()) {
            throw new \RuntimeException('Telegram said: '.($response->json('description') ?? 'error '.$response->status()));
        }
    }

    /**
     * Plain text works within 24 hours of the person last messaging the business number;
     * outside that window WhatsApp only delivers approved message templates.
     */
    private function whatsapp(string $number, string $text): void
    {
        if (! $this->whatsappReady()) {
            throw new \RuntimeException('WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID are not set in .env.');
        }

        $response = Http::timeout(10)->withToken(config('services.whatsapp.token'))->asJson()
            ->post('https://graph.facebook.com/v21.0/'.config('services.whatsapp.phone_number_id').'/messages', [
                'messaging_product' => 'whatsapp',
                'to' => ltrim($number, '+'),
                'type' => 'text',
                'text' => ['body' => $text, 'preview_url' => false],
            ]);

        if (! $response->successful()) {
            throw new \RuntimeException('WhatsApp said: '.($response->json('error.message') ?? 'error '.$response->status()));
        }
    }
}
