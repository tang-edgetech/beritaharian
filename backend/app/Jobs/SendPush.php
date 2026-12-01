<?php

namespace App\Jobs;

use App\Models\Push\PushDevice;
use App\Services\Push\ExpoPush;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Collection;

/**
 * Push to a set of devices in the background: breaking news to everyone who opted in, or one reader's phones.
 *
 * Each phone gets the text in its reader's language (profile.preferred_locale); phones nobody is signed in on get English.
 * Title and body can be:
 *   - a plain English string: looked up in lang/{locale}.json for each language (fixed texts), kept as it is when there is no translation;
 *   - an array of texts by language, e.g. ['en' => 'Breaking: Fire', 'ms' => 'Tergempar: Kebakaran'] (use SendPush::perLocale()),
 *     falling back to English for a language that is missing.
 */
class SendPush implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /**
     * @param  'breaking_news'|'report_updates'  $topic
     * @param  string|array<string, string>  $title
     * @param  string|array<string, string>  $body
     */
    public function __construct(public string $topic, public string|array $title, public string|array $body, public array $data = [], public ?int $userId = null) {}

    /**
     * Builds a text for every language the site has: SendPush::perLocale(fn ($locale) => __('Breaking: :title', [...], $locale)).
     *
     * @return array<string, string>
     */
    public static function perLocale(callable $text): array
    {
        return collect(config('app.locales'))->mapWithKeys(fn (string $locale) => [$locale => (string) $text($locale)])->all();
    }

    public function handle(ExpoPush $push): void
    {
        $fallback = config('app.fallback_locale', 'en');

        PushDevice::query()
            ->where($this->topic, true)
            ->when($this->userId, fn ($q) => $q->where('user_id', $this->userId))
            ->select(['id', 'token', 'user_id'])
            ->with('user.profile')
            ->chunkById(500, function (Collection $devices) use ($push, $fallback) {
                $devices
                    ->groupBy(fn (PushDevice $device) => $device->user?->preferredLocale() ?? $fallback)
                    ->each(fn (Collection $group, string $locale) => $push->send(
                        $group->pluck('token')->all(),
                        $this->text($this->title, $locale),
                        $this->text($this->body, $locale),
                        $this->data,
                    ));
            });
    }

    /** @param  string|array<string, string>  $text */
    public function text(string|array $text, string $locale): string
    {
        if (is_array($text)) {
            return (string) ($text[$locale] ?? $text[config('app.fallback_locale', 'en')] ?? reset($text));
        }

        return (string) __($text, [], $locale);
    }
}
