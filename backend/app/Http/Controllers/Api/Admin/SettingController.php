<?php

namespace App\Http\Controllers\Api\Admin;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Http\Middleware\AdminIpAllowlist;
use App\Services\Alerts\AlertSender;
use App\Services\Security\Captcha;
use App\Services\SettingService;
use App\Services\SiteCache;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\IpUtils;

class SettingController extends Controller
{
    public function __construct(private SettingService $settings) {}

    public function show(string $group): JsonResponse
    {
        $this->ensureGroup($group);

        return response()->json(['group' => $group, 'data' => $this->settings->group($group)]);
    }

    public function update(Request $request, string $group): JsonResponse
    {
        $this->ensureGroup($group);
        $data = $request->validate($this->settings->rules($group), [
            'enabled_locales.contains' => 'English is always on, because every story is written in English first.',
            'google_site_verification.regex' => 'Paste only the code inside content="…", not the whole meta tag.',
            'bing_site_verification.regex' => 'Paste only the code inside content="…", not the whole meta tag.',
            'google_analytics_id.regex' => 'A Google Analytics 4 ID looks like G-ABC123XYZ.',
            'google_tag_manager_id.regex' => 'A Tag Manager ID looks like GTM-ABC1234.',
            'meta_pixel_id.regex' => 'A Meta Pixel ID is a number, like 123456789012345.',
            'tiktok_pixel_id.regex' => 'A TikTok Pixel ID is capital letters and numbers, like C4ABCDEF1234567890.',
            'clarity_project_id.regex' => 'A Clarity project ID is lower-case letters and numbers, like abcd1234ef.',
        ]);
        if ($group === 'security' && array_key_exists('admin_ip_allowlist', $data)) {
            $data['admin_ip_allowlist'] = $this->checkAllowlist($request, $data['admin_ip_allowlist']);
        }

        $changes = $this->settings->update($group, $data);

        if ($changes) {
            activity('settings')->causedBy($request->user())->event('updated')
                ->withProperties([
                    'group' => $group,
                    'old' => collect($changes)->map->old->all(),
                    'attributes' => collect($changes)->map->new->all(),
                ])
                ->log(Str::headline($group).' settings changed');
            app(SiteCache::class)->refresh(['settings']); // the public site caches its settings
        }

        return response()->json([
            'message' => $changes ? Str::headline($group).' settings saved.' : 'Nothing changed.',
            'data' => $this->settings->group($group),
        ]);
    }

    /** GET /admin/alert-channels: whether the Telegram and WhatsApp keys are set, for Settings › Deploy. Never returns the keys. */
    public function alertChannels(AlertSender $alerts): JsonResponse
    {
        return response()->json(['data' => [
            ['key' => 'telegram', 'label' => 'Telegram', 'configured' => $alerts->telegramReady(), 'env' => ['TELEGRAM_BOT_TOKEN']],
            ['key' => 'whatsapp', 'label' => 'WhatsApp', 'configured' => $alerts->whatsappReady(), 'env' => ['WHATSAPP_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID']],
        ]]);
    }

    /** POST /admin/alert-channels/test: sends a test message to every chosen chat and number, using the saved settings. */
    public function testAlert(Request $request, AlertSender $alerts): JsonResponse
    {
        $site = $this->settings->get('general', 'site_name', 'Cendol Satay');
        $results = $alerts->send("✅ Test message from {$site}. Server alerts will arrive here. Sent by {$request->user()->name}.");

        if (! $results) {
            throw new FriendlyException('Nobody to send to yet. Tick Telegram or WhatsApp, add a chat ID or number, and save first.', 'NO_RECIPIENTS', 422);
        }

        $failed = array_values(array_filter($results, fn ($r) => ! $r['ok']));
        activity('settings')->causedBy($request->user())->event('alert_test')
            ->withProperties(['attributes' => ['sent' => count($results) - count($failed), 'failed' => count($failed)]])
            ->log('Sent a test server alert');

        return response()->json([
            'message' => $failed
                ? 'Sent to '.(count($results) - count($failed)).' of '.count($results).'. Not sent: '.implode('; ', array_map(fn ($r) => "{$r['to']} ({$r['error']})", $failed))
                : 'Test message sent to '.count($results).' '.Str::plural('recipient', count($results)).'.',
            'results' => $results,
        ], $failed && count($failed) === count($results) ? 422 : 200);
    }

    /** Public, no sign-in: only values marked public in config/settings.php */
    public function public(): JsonResponse
    {
        return response()->json(['data' => $this->settings->publicValues() + ['captcha' => app(Captcha::class)->publicConfig()]]);
    }

    /** Admin IP list: every line must be an IP or CIDR range, and it must include the address saving it, so nobody locks themselves out. */
    private function checkAllowlist(Request $request, mixed $list): array
    {
        $list = AdminIpAllowlist::clean($list);
        $bad = array_values(array_filter($list, fn ($v) => ! AdminIpAllowlist::valid($v)));
        if ($bad) {
            throw ValidationException::withMessages(['admin_ip_allowlist' => ['These are not IP addresses: '.implode(', ', $bad).'. Use addresses like 203.0.113.7 or ranges like 203.0.113.0/24.']]);
        }
        if ($list && ! IpUtils::checkIp((string) $request->ip(), $list)) {
            throw ValidationException::withMessages(['admin_ip_allowlist' => ["Your current address ({$request->ip()}) is not on the list, so saving it would lock you out. Add it first."]]);
        }

        return $list;
    }

    private function ensureGroup(string $group): void
    {
        if (! in_array($group, $this->settings->groups(), true)) {
            throw new FriendlyException("We couldn't find that settings page.", 'NOT_FOUND', 404);
        }
    }
}
