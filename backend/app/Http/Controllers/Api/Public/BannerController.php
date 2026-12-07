<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Models\Site\Banner;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** Home page banners and section promotions, for every reader. */
class BannerController extends Controller
{
    /**
     * GET /public/banners — live home banners, premium first, each level capped at what the page shows.
     * GET /public/banners?section=events — promotions pinned to that news section.
     */
    public function index(Request $request): JsonResponse
    {
        $locale = app()->getLocale();
        $section = $request->string('section')->trim()->limit(60, '')->toString();

        $query = Banner::live()->ordered()->with('image')->whereNotNull('image_id');
        $banners = $section !== ''
            ? $query->forSection($section)->limit(Banner::SECTION_MAX)->get()
            : $query->forHome()->get()->groupBy('level')->flatMap(fn ($group, $level) => $group->take(Banner::LEVEL_RULES[$level]['max'] ?? 0));

        return response()->json(['data' => $banners->map(fn (Banner $b) => [
            'id' => $b->ulid,
            'level' => $b->level,
            'section' => $b->section,
            'title' => $b->getTranslation('title', $locale),
            'subtitle' => $b->getTranslation('subtitle', $locale) ?: null,
            'button_label' => $b->getTranslation('button_label', $locale) ?: null,
            'image' => $b->image?->toPublic(),
            'action' => $b->action_type,
            'href' => $b->href(),
            'is_sponsored' => $b->is_sponsored,
            'starts_at' => $b->starts_at?->toIso8601String(),
            // so the site can drop the banner from its cache when it ends, and show "until …"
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

    /** POST /public/banners/views { ids: [] } — counts banners that came into view on one page (no personal data kept). */
    public function views(Request $request): Response
    {
        $ids = $request->validate(['ids' => ['required', 'array', 'max:20'], 'ids.*' => ['string', 'max:30']])['ids'];
        Banner::whereIn('ulid', array_unique($ids))->increment('views');

        return response()->noContent();
    }
}
