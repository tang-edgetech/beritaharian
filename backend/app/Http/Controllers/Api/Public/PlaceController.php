<?php

namespace App\Http\Controllers\Api\Public;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Http\Resources\Directory\Present;
use App\Models\Area;
use App\Models\Directory\Business;
use App\Models\Directory\BusinessLocation;
use App\Models\Directory\Review;
use App\Models\Directory\Sector;
use App\Services\Directory\DetailSchema;
use App\Services\Directory\FeaturedPlaces;
use App\Services\Directory\GooglePlaces;
use App\Services\Directory\OpeningHours;
use App\Services\SettingService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Read-only places for Peta Melaka (public site and, later, the app). No sign-in needed. */
class PlaceController extends Controller
{
    /**
     * GET /public/sectors — every active category with its filters and how many places it has.
     * A main category's count includes its sub-categories. meta.quick_picks lists the slugs chosen
     * in Admin › Settings › Places for the quick-pick buttons, in order.
     */
    /** GET /public/places/featured?sector=: the labelled Featured strip (paid plans with a featured tier). */
    public function featured(Request $request, FeaturedPlaces $featured): JsonResponse
    {
        $slug = (string) $request->query('sector', '');
        $sector = $slug !== '' ? Sector::where('slug', $slug)->first() : null;
        if ($slug !== '' && ! $sector) {
            return response()->json(['data' => []]);
        }

        return response()->json(['data' => $featured->list($sector)]);
    }

    public function sectors(SettingService $settings): JsonResponse
    {
        $sectors = Sector::ordered()->where('is_active', true)->with('parent')
            ->withCount(['businesses' => fn (Builder $b) => $b->active()])->get();

        $rows = $sectors->map(function (Sector $s) use ($sectors) {
            $row = Present::sector($s);
            if ($s->isMain()) {
                $row['places_count'] = $s->businesses_count + $sectors->where('parent_id', $s->id)->sum('businesses_count');
            }

            return $row;
        });

        $active = $sectors->pluck('slug')->all();
        $picks = array_values(array_filter((array) $settings->get('directory', 'quick_picks', []), fn ($slug) => in_array($slug, $active, true)));

        return response()->json(['data' => $rows, 'meta' => ['quick_picks' => $picks]]);
    }

    /**
     * GET /public/places/suggest?q=plu — what to show under the search box as someone types:
     * matching categories (in any language, e.g. "roti" finds Bakery) and up to 5 matching places.
     */
    public function suggest(Request $request): JsonResponse
    {
        $q = trim((string) $request->query('q'));
        if (mb_strlen($q) < 2) {
            return response()->json(['data' => ['categories' => [], 'places' => []]]);
        }
        // categories are few, so match their names in every language here rather than in SQL
        $categories = Sector::ordered()->where('is_active', true)->with('parent')->get()
            ->filter(fn (Sector $s) => collect($s->getTranslations('name'))->push($s->slug)
                ->contains(fn ($name) => is_string($name) && mb_stripos($name, $q) !== false))
            ->sortBy(fn (Sector $s) => $s->isMain() ? 1 : 0) // sub-categories (Plumber) before main ones (Services)
            ->take(6)
            ->map(fn (Sector $s) => Present::sectorRef($s))
            ->values();

        [$places] = $this->query($request);
        $places = $places->with(['business.sector.parent', 'area'])->limit(5)->get()
            ->unique('business_id')
            ->map(fn (BusinessLocation $l) => [
                'slug' => $l->business->slug,
                'name' => $l->business->displayName(),
                'sector' => Present::sectorRef($l->business->sector),
                'area' => $l->area?->getTranslation('name', app()->getLocale()),
            ])->values();

        return response()->json(['data' => ['categories' => $categories, 'places' => $places]]);
    }

    /**
     * GET /public/places?sector=&sights=1&area=&q=&open_now=1&lat=&lng=&radius_km=&sort=recommended|rating|distance|newest|name&details[halal]=1&per_page=
     * One row per branch, so a chain shows each of its shops on the map; one_each=1 gives one row per business.
     */
    public function index(Request $request): JsonResponse
    {
        [$query, $lat, $lng] = $this->query($request);
        $perPage = min(max((int) $request->query('per_page', 20), 1), 50);
        // one_each=1: a chain takes one row (its first branch that fits the filters), with its number of branches.
        // Near me keeps every branch, because the closest one is the point.
        $oneEach = $request->boolean('one_each') && $lat === null;
        if ($oneEach) {
            $firsts = (clone $query)->reorder()->toBase()->selectRaw('min(business_locations.id)')->groupBy('business_locations.business_id');
            $query->whereIn('business_locations.id', $firsts);
        }
        $page = $query->with(['business' => fn ($b) => $oneEach ? $b->withCount('locations') : $b, 'business.sector.parent', 'business.logo', 'business.photos', 'area', 'hours'])
            ->paginate($perPage)->withQueryString();

        return response()->json([
            'data' => collect($page->items())->map(fn (BusinessLocation $l) => Present::card($l, $lat, $lng)),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'per_page' => $page->perPage(), 'total' => $page->total()],
        ]);
    }

    /** GET /public/places/pins — same filters, every match as a small pin for the map (up to 2,000). */
    public function pins(Request $request): JsonResponse
    {
        [$query] = $this->query($request);
        $pins = $query->with(['business.sector'])->limit(2000)->get();

        return response()->json(['data' => $pins->map(fn (BusinessLocation $l) => Present::pin($l))]);
    }

    /** GET /public/places/{slug} */
    public function show(string $slug): JsonResponse
    {
        $business = $this->find($slug)->load(['sector.parent', 'logo', 'photos', 'locations.area', 'locations.hours', 'communityPhotos']);

        return response()->json(['data' => Present::detail($business)]);
    }

    /** GET /public/places/{slug}/reviews?sort=newest|helpful|highest|lowest&rating=&page= */
    public function reviews(Request $request, string $slug): JsonResponse
    {
        $business = $this->find($slug);
        $query = $business->reviews()->visible()->with(['user', 'photos', 'reply', 'location'])
            ->when((int) $request->query('rating'), fn (Builder $q, int $r) => $q->where('rating', $r));
        match ($request->query('sort')) {
            'helpful' => $query->orderByDesc('helpful_count')->latest('published_at'),
            'highest' => $query->orderByDesc('rating')->latest('published_at'),
            'lowest' => $query->orderBy('rating')->latest('published_at'),
            default => $query->latest('published_at'),
        };
        $page = $query->paginate(10)->withQueryString();

        return response()->json([
            'data' => collect($page->items())->map(fn (Review $r) => Present::review($r)),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'per_page' => $page->perPage(), 'total' => $page->total()],
        ]);
    }

    /** GET /public/places/{slug}/google — Google's rating and a few photos, or null when not linked or turned off. */
    public function google(string $slug, GooglePlaces $google): JsonResponse
    {
        $business = $this->find($slug);
        $summary = $business->google_place_id ? $google->summary($business->google_place_id) : null;

        return response()->json(['data' => $summary])->header('Cache-Control', 'public, max-age=600');
    }

    private function find(string $slug): Business
    {
        return Business::active()->where('slug', $slug)->first()
            ?? throw new FriendlyException('We couldn’t find that place.', 'NOT_FOUND', 404);
    }

    /** @return array{0: Builder, 1: ?float, 2: ?float} */
    private function query(Request $request): array
    {
        $lat = is_numeric($request->query('lat')) ? (float) $request->query('lat') : null;
        $lng = is_numeric($request->query('lng')) ? (float) $request->query('lng') : null;
        if ($lat !== null && (abs($lat) > 90 || $lng === null || abs($lng) > 180)) {
            $lat = $lng = null;
        }
        $sector = $request->query('sector') ? Sector::where('slug', $request->query('sector'))->first() : null;
        $q = trim((string) $request->query('q'));

        $query = BusinessLocation::query()
            ->whereHas('business', function (Builder $b) use ($request, $sector, $q) {
                $b->active();
                if ($request->query('sector')) {
                    // a main category also lists the places in its sub-categories
                    $b->whereIn('sector_id', $sector?->selfAndChildIds() ?? [0]);
                }
                if ($request->boolean('sights')) {
                    $b->whereIn('sector_id', Sector::sightIds() ?: [0]);
                }
                if ($sector && is_array($request->query('details'))) {
                    DetailSchema::filter($b, $sector, $request->query('details'));
                }
                if ($q !== '') {
                    $b->where(function (Builder $w) use ($q) {
                        if (in_array(DB::getDriverName(), ['mysql', 'mariadb'], true) && mb_strlen($q) >= 3) {
                            $w->whereFullText('search_text', $q);
                        } else {
                            $w->where('search_text', 'like', '%'.$q.'%');
                        }
                    });
                }
            })
            ->when($request->query('area'), function (Builder $b, $slug) {
                $area = Area::where('slug', $slug)->first();
                $b->whereIn('area_id', $area ? $area->selfAndChildIds() : [0]);
            })
            ->when($request->boolean('open_now'), fn (Builder $b) => $b->whereHas('hours', fn (Builder $h) => OpeningHours::constrainOpenAt($h, now())));

        // a rough box first, so the distance sort only looks at nearby rows
        if ($lat !== null && ($radius = (float) $request->query('radius_km'))) {
            $dLat = min($radius, 100) / 111;
            $dLng = $dLat / max(cos(deg2rad($lat)), 0.01);
            $query->whereBetween('latitude', [$lat - $dLat, $lat + $dLat])->whereBetween('longitude', [$lng - $dLng, $lng + $dLng]);
        }

        $sort = $request->query('sort', $lat !== null ? 'distance' : 'recommended');
        $businessColumn = fn (string $expression) => Business::selectRaw($expression)->whereColumn('businesses.id', 'business_locations.business_id');
        match (true) {
            $sort === 'distance' && $lat !== null => $query->orderByRaw(
                '((latitude - ?) * (latitude - ?)) + ((longitude - ?) * ? * (longitude - ?) * ?)',
                [$lat, $lat, $lng, cos(deg2rad($lat)), $lng, cos(deg2rad($lat))]
            ),
            $sort === 'rating' => $query->orderByDesc($businessColumn('rating_avg'))->orderByDesc($businessColumn('rating_count')),
            $sort === 'newest' => $query->orderByDesc($businessColumn('approved_at')),
            $sort === 'name' => $query->orderBy($businessColumn('slug')),
            // recommended: stars, weighted so one 5-star review doesn't beat fifty 4.6s; claimed listings next
            default => $query->orderByDesc($businessColumn('rating_avg * rating_count / (rating_count + 3)'))->orderByDesc($businessColumn('is_claimed')),
        };
        $query->orderBy('business_locations.id');

        return [$query, $lat, $lng];
    }
}
