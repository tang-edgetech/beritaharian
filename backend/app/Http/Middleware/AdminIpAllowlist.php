<?php

namespace App\Http\Middleware;

use App\Exceptions\FriendlyException;
use App\Services\SettingService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\IpUtils;
use Symfony\Component\HttpFoundation\Response;

/**
 * Settings › Security › Admin access: when the list is not empty, the admin API only answers
 * from those addresses (single IPs or CIDR ranges such as 203.0.113.0/24). Empty means anywhere.
 */
class AdminIpAllowlist
{
    public function __construct(private SettingService $settings) {}

    public function handle(Request $request, Closure $next): Response
    {
        $allowed = self::clean($this->settings->get('security', 'admin_ip_allowlist', []));

        if ($allowed && ! IpUtils::checkIp((string) $request->ip(), $allowed)) {
            throw new FriendlyException("The admin panel can't be opened from this network. Ask an admin to add your address.", 'IP_NOT_ALLOWED', 403);
        }

        return $next($request);
    }

    /** @return list<string> trimmed, non-empty entries */
    public static function clean(mixed $list): array
    {
        return array_values(array_filter(array_map(fn ($v) => trim((string) $v), (array) $list), fn ($v) => $v !== ''));
    }

    /** True when every entry is a valid IP address or CIDR range. */
    public static function valid(string $entry): bool
    {
        [$ip, $bits] = array_pad(explode('/', $entry, 2), 2, null);
        if (! filter_var($ip, FILTER_VALIDATE_IP)) {
            return false;
        }
        if ($bits === null) {
            return true;
        }
        $max = str_contains($ip, ':') ? 128 : 32;

        return ctype_digit($bits) && (int) $bits <= $max;
    }
}
