<?php

namespace App\Http\Middleware;

use App\Exceptions\FriendlyException;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Blocks people who must use two-step sign-in (their role needs it and no admin has turned it off for them) until they have set it up.
 * The two-factor set-up routes themselves are not behind this middleware.
 */
class EnsureTwoFactorWhenRequired
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if ($user && ! $user->hasTwoFactorEnabled() && $user->twoFactorRequired()) {
            throw new FriendlyException('Please turn on two-step sign-in to continue. It is required for your account.', 'TWO_FACTOR_SETUP_REQUIRED', 403);
        }

        return $next($request);
    }
}
