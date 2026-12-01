<?php

namespace App\Http\Controllers\Api\Admin;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Http\Middleware\AdminIpAllowlist;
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
        $data = $request->validate($this->settings->rules($group));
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
