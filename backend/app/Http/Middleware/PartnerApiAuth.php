<?php

namespace App\Http\Middleware;

use App\Exceptions\FriendlyException;
use App\Models\Partners\ApiKey;
use App\Models\Partners\ApiPartner;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

/**
 * The partner API's door. Every call needs:
 *  1. a live key in "Authorization: Bearer cs_…",
 *  2. a partner that is active,
 *  3. a caller IP on that partner's allowed list (an empty list lets nobody in),
 *  4. the scope the route asks for (partner.api:news:read …).
 * Every call, allowed or not, is written to api_request_logs for the partner's activity tab.
 */
class PartnerApiAuth
{
    public function handle(Request $request, Closure $next, ?string $scope = null): Response
    {
        $started = microtime(true);
        $key = null;
        $partner = null;

        try {
            $key = ApiKey::findLive((string) $request->bearerToken());
            $partner = $key?->partner;
            $this->check($request, $key, $partner, $scope);

            $request->attributes->set('partner', $partner);
            $request->attributes->set('api_key', $key);
            $response = $next($request);
        } catch (Throwable $e) {
            [$status, $code] = match (true) {
                $e instanceof FriendlyException => [$e->status, $e->errorCode],
                $e instanceof ValidationException => [422, 'VALIDATION_FAILED'],
                $e instanceof HttpExceptionInterface => [$e->getStatusCode(), $e->getStatusCode() === 429 ? 'TOO_MANY_REQUESTS' : null],
                default => [500, null],
            };
            $this->log($request, $partner, $key, $status, $code, $started);
            throw $e;
        }

        $this->log($request, $partner, $key, $response->getStatusCode(), null, $started);
        if ($response->getStatusCode() < 400) {
            $key->forceFill(['last_used_at' => now(), 'last_used_ip' => $request->ip()])->saveQuietly();
        }

        return $response;
    }

    private function check(Request $request, ?ApiKey $key, ?ApiPartner $partner, ?string $scope): void
    {
        if (! $key || ! $partner) {
            throw new FriendlyException('A valid API key is needed. Send it as "Authorization: Bearer <key>".', 'INVALID_KEY', 401);
        }
        if ($key->state() !== 'active') {
            throw new FriendlyException('This API key has been revoked or has expired. Ask Cendol Satay for a new one.', 'KEY_'.strtoupper($key->state()), 401);
        }
        if (! $partner->isActive()) {
            throw new FriendlyException('API access for this partner is paused. Please contact Cendol Satay.', 'PARTNER_SUSPENDED', 403);
        }
        if (! $partner->allowsIp($request->ip())) {
            throw new FriendlyException('Calls from this IP address are not allowed for your key. Ask Cendol Satay to add it to your allowed list.', 'IP_NOT_ALLOWED', 403);
        }
        if ($scope && ! $partner->can($scope)) {
            throw new FriendlyException("Your access does not include \"{$scope}\". Ask Cendol Satay if you need it.", 'SCOPE_MISSING', 403);
        }
    }

    private function log(Request $request, ?ApiPartner $partner, ?ApiKey $key, int $status, ?string $code, float $started): void
    {
        DB::table('api_request_logs')->insert([
            'api_partner_id' => $partner?->id,
            'api_key_id' => $key?->id,
            'method' => $request->method(),
            'path' => mb_substr('/'.$request->path(), 0, 255),
            'status' => $status,
            'code' => $code,
            'ip' => $request->ip(),
            'duration_ms' => (int) round((microtime(true) - $started) * 1000),
            'created_at' => now(),
        ]);
    }
}
