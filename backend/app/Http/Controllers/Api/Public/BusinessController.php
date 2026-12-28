<?php

namespace App\Http\Controllers\Api\Public;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Http\Resources\Directory\Present;
use App\Models\Area;
use App\Models\Directory\Business;
use App\Models\Directory\Sector;
use App\Models\Events\Event;
use App\Models\Site\Banner;
use App\Services\Directory\OpeningHours;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Businesses as businesses: one entry per business (not per branch), for the business directory and each business's
 * own page. Places (/public/places) stay about locations: the map, directions, opening hours and reviews.
 */
class BusinessController extends Controller
{
    public const SORTS = ['recommended', 'rating', 'reviews', 'newest', 'name'];

    /** GET /public/businesses?sector=&area=&q=&open_now=1&sort=recommended|rating|reviews|newest|name&per_page=&page= */
    public function index(Request $request): JsonResponse
    {
        $query = Business::active()->with(['sector.parent', 'logo', 'photos', 'locations.area'])->withCount('locations');

        if ($slug = (string) $request->query('sector', '')) {
            $sector = Sector::where('slug', $slug)->first();
            $query->whereIn('sector_id', $sector?->selfAndChildIds() ?? [0]);
        }
        if ($slug = (string) $request->query('area', '')) {
            $area = Area::where('slug', $slug)->first();
            $query->whereHas('locations', fn (Builder $l) => $l->whereIn('area_id', $area?->selfAndChildIds() ?? [0]));
        }
        $q = trim((string) $request->query('q'));
        if ($q !== '') {
            $query->where(function (Builder $w) use ($q) {
                $w->where('search_text', 'like', '%'.$q.'%')->orWhere('name', 'like', '%'.$q.'%');
                // whole words in any order ("aircon repair klebang"), the same search the map list uses
                if (in_array(DB::getDriverName(), ['mysql', 'mariadb'], true) && mb_strlen($q) >= 3) {
                    $w->orWhereFullText('search_text', $q);
                }
            });
        }
        if ($request->boolean('open_now')) {
            $query->whereHas('locations.hours', fn (Builder $h) => OpeningHours::constrainOpenAt($h, now()));
        }

        match (in_array($request->query('sort'), self::SORTS, true) ? $request->query('sort') : 'recommended') {
            'rating' => $query->orderByDesc('rating_avg')->orderByDesc('rating_count'),
            'reviews' => $query->orderByDesc('rating_count')->orderByDesc('rating_avg'),
            'newest' => $query->latest('id'),
            'name' => $query->orderBy('name->en'),
            // claimed businesses with good, well-reviewed ratings first, then the rest by name
            default => $query->orderByDesc('is_claimed')->orderByRaw('rating_avg * (case when rating_count > 20 then 20 else rating_count end) desc')->orderBy('name->en'),
        };

        $perPage = min(max((int) $request->query('per_page', 24), 1), 48);
        $page = $query->paginate($perPage)->withQueryString();

        return response()->json([
            'data' => collect($page->items())->map(fn (Business $b) => Present::businessCard($b)),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'per_page' => $page->perPage(), 'total' => $page->total()],
        ]);
    }

    /** GET /public/businesses/{slug} — the business page: who they are, every branch, reputation, news and promotions. */
    public function show(string $slug): JsonResponse
    {
        $business = Business::active()->where('slug', $slug)->first()
            ?? throw new FriendlyException('We couldn’t find that business.', 'NOT_FOUND', 404);
        $business->load(['sector.parent', 'logo', 'photos', 'locations.area', 'locations.hours', 'communityPhotos']);
        $locale = app()->getLocale();

        $related = Business::active()->whereKeyNot($business->id)
            ->when($business->sector_id, fn (Builder $q) => $q->where('sector_id', $business->sector_id))
            ->with(['sector.parent', 'logo', 'photos', 'locations.area'])->withCount('locations')
            ->orderByDesc('rating_avg')->orderByDesc('rating_count')->limit(4)->get();

        return response()->json(['data' => [
            ...Present::detail($business),
            'created_at' => $business->created_at?->toIso8601String(),
            // the business's own live adverts and pinned promotions
            'promotions' => Banner::live()->where('business_id', $business->id)->whereNotNull('image_id')->with('image')->ordered()->limit(6)->get()
                ->map(fn (Banner $b) => $b->toPublic($locale))->values(),
            'related' => $related->map(fn (Business $b) => Present::businessCard($b))->values(),
            'events' => Event::visible()->upcoming()->where('business_id', $business->id)->with(['cover', 'area', 'business.logo'])->soonest()->limit(6)->get()
                ->map(fn (Event $e) => $e->toCard($locale))->values(),
        ]]);
    }
}
