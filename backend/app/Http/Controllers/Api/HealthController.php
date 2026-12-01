<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\HealthCheck;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * GET /api/v1/health, for an uptime monitor (e.g. UptimeRobot, Better Stack).
 *
 * Everyone gets only { status }: "ok", "warn" (something needs a look soon) or "fail" (HTTP 503).
 * Send the X-Health-Token header with HEALTH_TOKEN from .env to see each check.
 */
class HealthController extends Controller
{
    public function __invoke(Request $request, HealthCheck $health): JsonResponse
    {
        $checks = $health->run();
        $status = $health->overall($checks);

        $token = (string) config('app.health_token');
        $body = ['status' => $status];
        if ($token !== '' && hash_equals($token, (string) $request->header('X-Health-Token'))) {
            $body['checks'] = $checks;
        }

        return response()->json($body, $status === HealthCheck::FAIL ? 503 : 200)
            ->header('Cache-Control', 'no-store');
    }
}
