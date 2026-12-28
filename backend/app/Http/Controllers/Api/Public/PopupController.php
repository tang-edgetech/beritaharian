<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Models\Site\Popup;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;

/** Landing popups for the website. The site picks the one that fits the page and the reader. */
class PopupController extends Controller
{
    /** Most a page is offered; only one of them opens. */
    private const MAX = 10;

    /** GET /public/popups — live popups, highest priority first. */
    public function index(): JsonResponse
    {
        $locale = app()->getLocale();
        $popups = Popup::live()->ordered()->with('image')->limit(self::MAX)->get();

        return response()->json(['data' => $popups->map(fn (Popup $p) => $p->toPublic($locale))->values()]);
    }

    /** POST /public/popups/{popup}/{event} — counts a view, a tap or a close (no personal data kept). */
    public function track(Popup $popup, string $event): Response
    {
        abort_unless(in_array($event, ['view', 'click', 'close'], true), 404);
        $column = ['view' => 'views', 'click' => 'clicks', 'close' => 'closes'][$event];
        // a plain query, so counting doesn't refresh the site's cache
        Popup::whereKey($popup->id)->increment($column);

        return response()->noContent();
    }
}
