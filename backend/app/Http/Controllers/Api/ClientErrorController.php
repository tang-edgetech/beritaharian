<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;
use Sentry\Severity;
use Sentry\State\Scope;

use function Sentry\captureMessage;
use function Sentry\withScope;

/**
 * POST /api/v1/client-errors: the website, admin and app report crashes here, so one place
 * (storage/logs/client-errors.log, and Sentry when it is switched on) shows every error.
 * Going through the API keeps Sentry's address out of the sites' Content-Security-Policy.
 * Never send personal details: the front ends send only the message, stack, page path and app version.
 */
class ClientErrorController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $data = $request->validate([
            'source' => ['required', 'in:web,admin,mobile'],
            'message' => ['required', 'string', 'max:500'],
            'stack' => ['nullable', 'string', 'max:4000'],
            'path' => ['nullable', 'string', 'max:300'],
            'digest' => ['nullable', 'string', 'max:100'],
            'release' => ['nullable', 'string', 'max:60'],
        ]);

        // Drop query strings: they can carry search words, emails or tokens.
        $path = isset($data['path']) ? strtok($data['path'], '?#') : null;
        $context = [
            'source' => $data['source'],
            'path' => $path,
            'digest' => $data['digest'] ?? null,
            'release' => $data['release'] ?? null,
            'user_id' => $request->user('sanctum')?->id,
            'user_agent' => str($request->userAgent() ?? '')->limit(200)->toString(),
            'stack' => $data['stack'] ?? null,
        ];

        Log::channel('client')->error($data['message'], $context);

        if (config('sentry.dsn')) {
            withScope(function (Scope $scope) use ($data, $context): void {
                $scope->setTag('source', $data['source']);
                if ($context['path']) {
                    $scope->setTag('path', $context['path']);
                }
                $scope->setContext('client', array_filter($context));
                captureMessage("[{$data['source']}] {$data['message']}", Severity::error());
            });
        }

        return response()->noContent();
    }
}
