<?php

namespace App\Http\Controllers\Api\Public;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Http\Resources\Civic\IncidentPresent;
use App\Models\Area;
use App\Models\Civic\Incident;
use App\Models\Civic\IncidentType;
use App\Services\Civic\AlertReactions;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/** Verified civic alerts for the public site and the app. Only staff-written text and blurred photos. */
class AlertController extends Controller
{
    private const WITH = ['type', 'area', 'publicPhotos'];

    /** GET /public/alert-types: what readers can report. */
    public function types(): JsonResponse
    {
        return response()->json(['data' => IncidentType::where('is_active', true)->ordered()->get()->map(fn ($t) => IncidentPresent::type($t))]);
    }

    /**
     * GET /public/alerts?state=active|resolved|all&type=&area=&severity=&q=&date=2026-12-28&sort=severity|distance&lat=&lng=&page=
     * date: alerts published that day, resolved ones too unless a state is given.
     */
    public function index(Request $request): JsonResponse
    {
        [$query, $lat, $lng] = $this->query($request);
        $perPage = min(max((int) $request->query('per_page', 20), 1), 50);
        $page = $query->with(self::WITH)->paginate($perPage)->withQueryString();

        return response()->json([
            'data' => collect($page->items())->map(fn (Incident $i) => IncidentPresent::alert($i, $lat, $lng)),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'per_page' => $page->perPage(), 'total' => $page->total()],
        ]);
    }

    /** GET /public/alerts/nearby?lat=&lng=: active alerts close enough to ask this reader "Is this still happening?", nearest first. */
    public function nearby(Request $request, AlertReactions $reactions): JsonResponse
    {
        $at = $request->validate(['lat' => ['required', 'numeric', 'between:-90,90'], 'lng' => ['required', 'numeric', 'between:-180,180']]);
        $lat = (float) $at['lat'];
        $lng = (float) $at['lng'];

        return response()->json(['data' => $reactions->near($lat, $lng)->map(fn (Incident $i) => IncidentPresent::alert($i, $lat, $lng))])
            ->header('Cache-Control', 'private, no-store');
    }

    /** GET /public/alerts/pins: every matching alert as a light map pin. */
    public function pins(Request $request): JsonResponse
    {
        [$query] = $this->query($request);

        return response()->json(['data' => $query->with('type')->limit(1000)->get()->map(fn (Incident $i) => IncidentPresent::alertPin($i))]);
    }

    /**
     * GET /public/alerts/summary?area=: the figures on the live board. Active alerts in all and by kind, new and resolved
     * in the last 7 days (today included), and how many went up on each of those days.
     */
    public function summary(Request $request): JsonResponse
    {
        $alerts = fn () => Incident::alerts()->when($request->query('area'), fn (Builder $q, $slug) => $this->inArea($q, $slug));
        $from = today()->subDays(6);
        $published = $alerts()->where('alert_published_at', '>=', $from)->pluck('alert_published_at')->countBy(fn ($at) => Carbon::parse($at)->toDateString());
        $active = $alerts()->activeAlerts()->with('type')->get(['id', 'incident_type_id']);

        return response()->json(['data' => [
            'active' => $active->count(),
            'new_7_days' => $published->sum(),
            'resolved_7_days' => $alerts()->endedAlerts()->whereRaw('coalesce(resolved_at, expires_at) >= ?', [$from])->count(),
            'days' => collect(range(0, 6))->map(fn (int $n) => $from->copy()->addDays($n)->toDateString())->map(fn (string $date) => ['date' => $date, 'count' => $published->get($date, 0)]),
            'types' => (object) $active->countBy(fn (Incident $i) => $i->type?->slug ?? 'other')->all(),
        ]]);
    }

    /** GET /public/alerts/{ref} */
    public function show(string $ref): JsonResponse
    {
        $incident = Incident::alerts()->with([...self::WITH, 'reporter'])->where('reference_no', $ref)->first();
        if (! $incident) {
            throw new FriendlyException('We couldn’t find that alert. It may have been taken down.', 'NOT_FOUND', 404);
        }

        return response()->json(['data' => IncidentPresent::alertDetail($incident)]);
    }

    private function inArea(Builder $query, string $slug): Builder
    {
        $area = Area::where('slug', $slug)->first();

        return $query->whereIn('area_id', $area ? $area->selfAndChildIds() : [0]);
    }

    /** A real calendar day like 2026-12-28, or null. */
    private function day(Request $request): ?Carbon
    {
        $date = $request->query('date');

        return is_string($date) && preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $date, $m) && checkdate((int) $m[2], (int) $m[3], (int) $m[1]) ? Carbon::parse($date)->startOfDay() : null;
    }

    /** @return array{0: Builder, 1: ?float, 2: ?float} */
    private function query(Request $request): array
    {
        $lat = is_numeric($request->query('lat')) ? (float) $request->query('lat') : null;
        $lng = is_numeric($request->query('lng')) ? (float) $request->query('lng') : null;
        if ($lat === null || $lng === null) {
            $lat = $lng = null;
        }

        $day = $this->day($request);

        $query = Incident::alerts()
            ->when($day, fn (Builder $q) => $q->whereBetween('alert_published_at', [$day, $day->copy()->endOfDay()]))
            ->when($request->query('state', $day ? 'all' : 'active'), fn (Builder $q, $state) => match ($state) {
                'resolved' => $q->endedAlerts(),
                'all' => $q,
                default => $q->activeAlerts(),
            })
            ->when($request->query('type'), fn (Builder $q, $slug) => $q->whereHas('type', fn (Builder $t) => $t->whereIn('slug', (array) $slug)))
            ->when($request->query('severity'), fn (Builder $q, $s) => $q->whereIn('severity', (array) $s))
            ->when($request->query('area'), fn (Builder $q, $slug) => $this->inArea($q, $slug))
            ->when(trim((string) $request->query('q')), fn (Builder $q, $term) => $q->where(fn (Builder $w) => $w
                ->where('public_title', 'like', "%{$term}%")->orWhere('public_summary', 'like', "%{$term}%")->orWhere('public_address', 'like', "%{$term}%")));

        if ($lat !== null && $request->query('sort') === 'distance') {
            $cos = cos(deg2rad($lat));
            $query->orderByRaw('((latitude - ?) * (latitude - ?)) + ((longitude - ?) * ? * (longitude - ?) * ?)', [$lat, $lat, $lng, $cos, $lng, $cos]);
        } else {
            if ($request->query('sort') === 'severity') {
                $query->orderByRaw("case severity when 'critical' then 0 when 'high' then 1 when 'medium' then 2 else 3 end");
            }
            $query->orderByDesc('alert_published_at');
        }
        $query->orderByDesc('id');

        return [$query, $lat, $lng];
    }
}
