<?php

namespace App\Http\Controllers\Api\Public;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Http\Resources\Billing\SalesPresent;
use App\Models\Area;
use App\Models\Billing\AdSlot;
use App\Models\Billing\Placement;
use App\Models\Directory\Business;
use App\Models\Directory\Sector;
use App\Services\Billing\PlacementService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Paid promotions for the public site, always shown with a "Sponsored" label and never mixed
 * into the normal order of places or reviews. Also counts page views and contact taps for owners.
 */
class SponsoredController extends Controller
{
    /** GET /public/sponsored?slot=home_top&sector=&area= */
    public function index(Request $request, PlacementService $placements): JsonResponse
    {
        $slot = AdSlot::where('slug', (string) $request->query('slot'))->where('is_active', true)->first();
        if (! $slot) {
            return response()->json(['data' => []]);
        }
        $sector = $request->query('sector') ? Sector::where('slug', $request->query('sector'))->first() : null;
        $area = $request->query('area') ? Area::where('slug', $request->query('area'))->first() : null;

        return response()->json([
            'slot' => ['slug' => $slot->slug, 'kind' => $slot->kind],
            'data' => $placements->live($slot, $sector, $area)->map(fn (Placement $p) => SalesPresent::sponsored($p)),
        ]);
    }

    /** POST /public/sponsored/{placement}/click */
    public function click(Placement $placement): JsonResponse
    {
        if ($placement->status === Placement::SCHEDULED) {
            $placement->increment('clicks');
        }

        return response()->json(['ok' => true]);
    }

    /** POST /public/places/{slug}/view  and  /public/places/{slug}/contact { kind? } */
    public function view(string $slug): JsonResponse
    {
        return $this->count($slug, 'views');
    }

    /** kind=website is a tap on the "Official Website" button: a contact tap that is also counted on its own. */
    public function contact(Request $request, string $slug): JsonResponse
    {
        return $this->count($slug, 'contact_clicks', $request->input('kind') === 'website' ? ['website_clicks' => DB::raw('website_clicks + 1')] : []);
    }

    private function count(string $slug, string $column, array $extra = []): JsonResponse
    {
        $id = Business::active()->where('slug', $slug)->value('id') ?? throw new FriendlyException('We couldn’t find that place.', 'NOT_FOUND', 404);
        $day = today()->toDateString();
        DB::table('business_daily_views')->insertOrIgnore(['business_id' => $id, 'day' => $day, 'views' => 0, 'contact_clicks' => 0]);
        DB::table('business_daily_views')->where(['business_id' => $id, 'day' => $day])->increment($column, 1, $extra);

        return response()->json(['ok' => true]);
    }
}
