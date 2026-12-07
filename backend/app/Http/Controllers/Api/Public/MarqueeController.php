<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Models\Site\MarqueeItem;
use App\Services\SettingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;

/** The running marquee under the site header: hot deals, limited offers and urgent notices. */
class MarqueeController extends Controller
{
    /** GET /public/marquee — live lines, urgent first, in the reader's language. */
    public function index(): JsonResponse
    {
        if (! app(SettingService::class)->get('general', 'marquee_enabled', true)) {
            return response()->json(['data' => []]);
        }
        $locale = app()->getLocale();
        $items = MarqueeItem::live()->ordered()->limit(MarqueeItem::MAX_LIVE)->get();

        return response()->json(['data' => $items->map(fn (MarqueeItem $m) => [
            'id' => $m->ulid,
            'kind' => $m->kind,
            'text' => $m->getTranslation('text', $locale),
            'action' => $m->action_type,
            'href' => $m->href(),
            'is_sponsored' => $m->is_sponsored,
            'ends_at' => $m->ends_at?->toIso8601String(),
        ])->values()]);
    }

    /** POST /public/marquee/{item}/click — counts a tap (no personal data kept). */
    public function click(MarqueeItem $item): Response
    {
        MarqueeItem::whereKey($item->id)->increment('clicks');

        return response()->noContent();
    }
}
