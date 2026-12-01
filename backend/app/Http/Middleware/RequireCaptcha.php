<?php

namespace App\Http\Middleware;

use App\Exceptions\FriendlyException;
use App\Services\Security\Captcha;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** The form must carry a passed captcha: field "captcha_token" or header "X-Captcha-Token". */
class RequireCaptcha
{
    public function __construct(private Captcha $captcha) {}

    public function handle(Request $request, Closure $next): Response
    {
        $token = $request->input('captcha_token') ?: $request->header('X-Captcha-Token');
        if (! $this->captcha->verify(is_string($token) ? $token : null, $request->ip())) {
            throw new FriendlyException('Please complete the "I am human" check and try again.', 'CAPTCHA_FAILED', 422);
        }

        return $next($request);
    }
}
