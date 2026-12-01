<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use Symfony\Component\HttpFoundation\Response;

/**
 * Answers in the reader's language: names, stories and messages in Bahasa Melayu ("ms") or
 * Simplified Chinese ("zh") when the site or app asks for it, English otherwise (and wherever a text has no translation yet).
 *
 * The front ends send X-Locale (or ?lang=). The browser's own Accept-Language is ignored on purpose,
 * so staff using the admin always see English whatever their computer's language.
 */
class SetLocale
{
    public function handle(Request $request, Closure $next): Response
    {
        $wanted = strtolower(substr((string) ($request->header('X-Locale') ?: $request->query('lang', '')), 0, 2));
        $locale = in_array($wanted, config('app.locales'), true) ? $wanted : config('app.fallback_locale', 'en');
        App::setLocale($locale);

        $response = $next($request);
        $response->headers->set('Content-Language', $locale);
        if ($request->isMethod('GET')) {
            $response->setVary(array_unique([...$response->getVary(), 'X-Locale']));
        }

        return $response;
    }
}
