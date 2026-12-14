<?php

namespace App\Services\Partners;

use App\Exceptions\FriendlyException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;

/**
 * Outgoing calls to addresses a partner gave us (feeds, pictures, webhooks). Only http(s) to public internet
 * addresses, a few redirects at most (each one checked again), a short timeout and a size limit, so a partner
 * can't make us reach our own servers or download something huge.
 */
class SafeHttp
{
    private const MAX_REDIRECTS = 3;

    /** GET a URL and return the body, or throw a FriendlyException saying what went wrong. */
    public function get(string $url, int $maxBytes, array $headers = []): Response
    {
        for ($hop = 0; $hop <= self::MAX_REDIRECTS; $hop++) {
            $this->assertPublic($url);
            $response = Http::withOptions(['allow_redirects' => false])
                ->withHeaders(['User-Agent' => 'CendolSatay-Partners/1.0'] + $headers)
                ->timeout(config('partners.http_timeout'))
                ->get($url);
            if ($response->redirect() && $response->header('Location')) {
                $url = $this->resolve($url, $response->header('Location'));

                continue;
            }
            if (strlen($response->body()) > $maxBytes) {
                throw new FriendlyException('The file is too large.', 'TOO_LARGE');
            }

            return $response;
        }
        throw new FriendlyException('Too many redirects.', 'TOO_MANY_REDIRECTS');
    }

    /** POST JSON to a URL (no redirects followed). */
    public function postJson(string $url, string $body, array $headers): Response
    {
        $this->assertPublic($url);

        return Http::withOptions(['allow_redirects' => false])
            ->withHeaders($headers)
            ->withBody($body, 'application/json')
            ->timeout(config('partners.http_timeout'))
            ->post($url);
    }

    /** Throws unless the URL is http(s) and its host resolves only to public addresses. */
    public function assertPublic(string $url): void
    {
        $parts = parse_url($url);
        $scheme = strtolower($parts['scheme'] ?? '');
        $host = $parts['host'] ?? '';
        if (! in_array($scheme, ['http', 'https'], true) || $host === '' || isset($parts['user'])) {
            throw new FriendlyException('Only http:// or https:// addresses can be used.', 'URL_NOT_ALLOWED');
        }
        if (config('partners.allow_private_urls')) {
            return;
        }
        $host = trim($host, '[]');
        $ips = filter_var($host, FILTER_VALIDATE_IP) ? [$host] : $this->lookup($host);
        if (! $ips) {
            throw new FriendlyException("We couldn't find the server \"{$host}\".", 'HOST_NOT_FOUND');
        }
        foreach ($ips as $ip) {
            if (! filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
                throw new FriendlyException('That address points to a private network and cannot be used.', 'URL_NOT_ALLOWED');
            }
        }
    }

    /** @return list<string> */
    private function lookup(string $host): array
    {
        $ips = gethostbynamel($host) ?: [];
        foreach (@dns_get_record($host, DNS_AAAA) ?: [] as $record) {
            if (! empty($record['ipv6'])) {
                $ips[] = $record['ipv6'];
            }
        }

        return $ips;
    }

    private function resolve(string $base, string $location): string
    {
        if (preg_match('#^https?://#i', $location)) {
            return $location;
        }
        $parts = parse_url($base);
        $origin = $parts['scheme'].'://'.$parts['host'].(isset($parts['port']) ? ':'.$parts['port'] : '');

        return str_starts_with($location, '/') ? $origin.$location : $origin.'/'.ltrim($location, '/');
    }
}
