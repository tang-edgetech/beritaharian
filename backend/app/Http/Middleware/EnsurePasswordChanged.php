<?php

namespace App\Http\Middleware;

use App\Exceptions\FriendlyException;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Keeps someone out of the admin until they replace a password they were given (for example the
 * primary account's default password). Changing it (PUT account/password) is outside the admin routes.
 */
class EnsurePasswordChanged
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->user()?->password_change_required) {
            throw new FriendlyException('Please choose a new password to continue. The one you signed in with was only for the first sign-in.', 'PASSWORD_CHANGE_REQUIRED', 403);
        }

        return $next($request);
    }
}
