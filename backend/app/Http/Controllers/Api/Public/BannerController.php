<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Models\Site\Banner;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;

/** The home page slider, for every reader. */
class BannerController extends Controller
{
    /** GET /public/banners — live banners in slider order, in the reader's language. */
    public function index(): JsonResponse
    {
        $locale = app()->getLocale();
        $banners = Banner::live()->ordered()->with('image')->whereNotNull('image_id')->limit(Banner::MAX_LIVE)->get();

        return response()->json(['data' => $banners->map(fn (Banner $b) => [
            'id' => $b->ulid,
            'title' => $b->getTranslation('title', $locale),
            'subtitle' => $b->getTranslation('subtitle', $locale) ?: null,
            'button_label' => $b->getTranslation('button_label', $locale) ?: null,
            'image' => $b->image?->toPublic(),
            'action' => $b->action_type,
            'href' => $b->href(),
            'is_sponsored' => $b->is_sponsored,
            // so the site can drop the banner from its cache when it ends
            'ends_at' => $b->ends_at?->toIso8601String(),
        ])->values()]);
    }

    /** POST /public/banners/{banner}/click — counts a tap (no personal data kept). */
    public function click(Banner $banner): Response
    {
        // a plain query, so counting doesn't refresh the site's cache
        Banner::whereKey($banner->id)->increment('clicks');

        return response()->noContent();
    }
}
