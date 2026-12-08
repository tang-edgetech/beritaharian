<?php

namespace App\Http\Controllers\Api\Public;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Http\Resources\Directory\Present;
use App\Models\Directory\Business;
use App\Models\Site\Banner;
use App\Models\Site\BusinessSite;
use App\Services\Sites\SiteService;
use App\Services\Sites\SiteStats;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

/** Business websites as readers see them, at /site/{business slug}. */
class SiteController extends Controller
{
    /**
     * GET /public/sites/{slug}
     * The published copy only, in the reader's language, with what comes from the listing
     * (hours, locations, contacts, reviews, rating) and the business's live promotions.
     */
    public function show(string $slug, SiteService $sites): JsonResponse
    {
        $business = Business::active()->where('slug', $slug)->first();
        $site = $business?->site;
        if (! $site || ! $site->setRelation('business', $business)->isOnline()) {
            throw new FriendlyException('We couldn’t find that website.', 'NOT_FOUND', 404);
        }
        $business->load(['sector.parent', 'logo', 'photos', 'locations.area', 'locations.hours', 'communityPhotos']);
        $locale = app()->getLocale();

        return response()->json(['data' => [
            ...$sites->presentPublic($site, $locale),
            'id' => $site->ulid,
            'place' => Present::detail($business),
            'promotions' => Banner::live()->ordered()->with('image')->where('business_id', $business->id)->whereNotNull('image_id')->limit(6)->get()
                ->map(fn (Banner $b) => $b->toPublic($locale))->values(),
        ]]);
    }

    /** GET /public/sites — every website that is online, for the sitemap. */
    public function index(): JsonResponse
    {
        $sites = BusinessSite::published()->with('business')->get()->filter(fn (BusinessSite $s) => $s->isOnline());

        return response()->json(['data' => $sites->map(fn (BusinessSite $s) => [
            'slug' => $s->business->slug,
            'updated_at' => ($s->published_at ?? $s->updated_at)?->toIso8601String(),
        ])->values()]);
    }

    /** POST /public/sites/{slug}/view — counts a visit (no personal data kept). */
    public function view(string $slug, SiteStats $stats): Response
    {
        if ($site = $this->liveSite($slug)) {
            $stats->visit($site);
        }

        return response()->noContent();
    }

    /** POST /public/sites/{slug}/tap { kind: whatsapp|call|directions } */
    public function tap(Request $request, string $slug, SiteStats $stats): Response
    {
        $data = $request->validate(['kind' => ['required', Rule::in(array_keys(SiteStats::TAPS))]]);
        if ($site = $this->liveSite($slug)) {
            $stats->tap($site, $data['kind']);
        }

        return response()->noContent();
    }

    /** POST /public/sites/{slug}/sections { sections: [about, offerings, …] }: sections one visit scrolled to. */
    public function sections(Request $request, string $slug, SiteStats $stats): Response
    {
        $data = $request->validate(['sections' => ['required', 'array', 'max:20'], 'sections.*' => ['string', 'max:20']]);
        if ($site = $this->liveSite($slug)) {
            $stats->sections($site, $data['sections']);
        }

        return response()->noContent();
    }

    private function liveSite(string $slug): ?BusinessSite
    {
        $id = Business::where('slug', $slug)->value('id');

        return $id ? BusinessSite::where('business_id', $id)->where('status', BusinessSite::LIVE)->first() : null;
    }
}
