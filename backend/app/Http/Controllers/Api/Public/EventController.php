<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Models\Area;
use App\Models\Events\Event;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Validation\Rule;

/** What's on: the events list, the front of the Events page, and one event. */
class EventController extends Controller
{
    private const WITH = ['cover', 'area', 'business.logo'];

    /** GET /public/events?when=upcoming|weekend|month|past&date=2026-12-31&kind=&area=&q=&page=   (date: on that day, whatever `when` says) */
    public function index(Request $request): JsonResponse
    {
        $data = $request->validate([
            'when' => ['nullable', Rule::in(['upcoming', 'weekend', 'month', 'past'])],
            'date' => ['nullable', 'date_format:Y-m-d'],
            'kind' => ['nullable', Rule::in(Event::KINDS)],
            'area' => ['nullable', 'string', 'max:80'],
            'q' => ['nullable', 'string', 'max:80'],
            'business' => ['nullable', 'string', 'max:140'],
        ]);
        $locale = app()->getLocale();
        $when = $data['when'] ?? 'upcoming';

        $query = Event::visible()->with(self::WITH)
            ->when($data['kind'] ?? null, fn (Builder $q, $kind) => $q->where('kind', $kind))
            ->when($data['business'] ?? null, fn (Builder $q, $slug) => $q->whereHas('business', fn (Builder $b) => $b->where('slug', $slug)))
            ->when($data['q'] ?? null, fn (Builder $q, $text) => $q->where(fn (Builder $w) => $w->where('title', 'like', "%{$text}%")->orWhere('venue_name', 'like', "%{$text}%")))
            ->when($data['area'] ?? null, function (Builder $q, $slug) {
                $area = Area::where('slug', $slug)->first();
                $q->whereIn('area_id', $area ? $area->selfAndChildIds() : [0]);
            });

        if ($date = $data['date'] ?? null) {
            $when = 'date';
            $query->onDay(Carbon::parse($date));
        }
        match ($when) {
            'date' => null,
            'weekend' => $query->between(...$this->weekend()),
            'month' => $query->between(now(), now()->endOfMonth()),
            'past' => $query->past(),
            default => $query->upcoming(),
        };
        $when === 'past' ? $query->orderByDesc('starts_at') : $query->soonest();

        $page = $query->paginate(min(max((int) $request->query('per_page', 12), 1), 48))->withQueryString();

        return response()->json([
            'data' => collect($page->items())->map(fn (Event $e) => $e->toCard($locale)),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'per_page' => $page->perPage(), 'total' => $page->total()],
        ]);
    }

    /** GET /public/events/front — the top of the Events page: the featured ones, this weekend and what kinds are on. */
    public function front(): JsonResponse
    {
        $locale = app()->getLocale();
        $featured = Event::visible()->upcoming()->where('is_featured', true)->with(self::WITH)->soonest()->limit(4)->get();
        if ($featured->isEmpty()) {
            $featured = Event::visible()->upcoming()->whereNotNull('cover_id')->with(self::WITH)->soonest()->limit(1)->get();
        }
        $weekend = Event::visible()->between(...$this->weekend())->with(self::WITH)->soonest()->limit(8)->get();
        $kinds = Event::visible()->upcoming()->selectRaw('kind, count(*) as total')->groupBy('kind')->pluck('total', 'kind');
        $closing = Event::visible()->upcoming()->whereBetween('deadline_at', [now(), now()->addDays(14)])->with(self::WITH)->orderBy('deadline_at')->limit(4)->get();

        return response()->json(['data' => [
            'featured' => $featured->map(fn (Event $e) => $e->toCard($locale))->values(),
            'weekend' => $weekend->map(fn (Event $e) => $e->toCard($locale))->values(),
            'closing_soon' => $closing->map(fn (Event $e) => $e->toCard($locale))->values(),
            'kinds' => collect(Event::KINDS)->map(fn ($k) => ['kind' => $k, 'count' => (int) ($kinds[$k] ?? 0)])->filter(fn ($k) => $k['count'] > 0)->values(),
            'upcoming_total' => Event::visible()->upcoming()->count(),
            'days' => $this->days(),
        ]]);
    }

    /** GET /public/events/pins: events that aren't over and have a spot on the map. */
    public function pins(): JsonResponse
    {
        $locale = app()->getLocale();
        $events = Event::visible()->upcoming()->whereNotNull('latitude')->whereNotNull('longitude')->with(self::WITH)->soonest()->limit(300)->get();

        return response()->json(['data' => $events->map(fn (Event $e) => $e->toCard($locale) + ['latitude' => $e->latitude, 'longitude' => $e->longitude])]);
    }

    /** The next seven days, today first, with how many events are on each. */
    private function days(): Collection
    {
        $from = today();
        $events = Event::visible()->between($from->copy(), $from->copy()->addDays(6)->endOfDay())->get(['starts_at', 'ends_at']);

        return collect(range(0, 6))->map(function (int $n) use ($from, $events) {
            $day = $from->copy()->addDays($n);

            return ['date' => $day->toDateString(), 'count' => $events->filter(fn (Event $e) => $e->isOn($day))->count()];
        });
    }

    /** GET /public/events/{slug} */
    public function show(string $slug): JsonResponse
    {
        $event = Event::visible()->where('slug', $slug)->with([...self::WITH, 'ctaArticle.category'])->firstOrFail();
        $locale = app()->getLocale();
        $related = Event::visible()->upcoming()->whereKeyNot($event->id)->with(self::WITH)
            ->orderByRaw('case when kind = ? then 0 else 1 end', [$event->kind])
            ->orderByRaw('case when business_id = ? then 0 else 1 end', [$event->business_id ?? 0])
            ->soonest()->limit(3)->get();
        $more = $event->business_id
            ? Event::visible()->upcoming()->where('business_id', $event->business_id)->whereKeyNot($event->id)->count()
            : 0;

        return response()->json(['data' => $event->toPublic($locale) + [
            'related' => $related->map(fn (Event $e) => $e->toCard($locale))->values(),
            'more_from_organiser' => $more,
        ]]);
    }

    /** POST /public/events/{event}/{view|click} — counts readers and taps on the button. */
    public function track(Event $event, string $what): JsonResponse
    {
        if ($event->status === Event::PUBLISHED) {
            Event::whereKey($event->id)->increment($what === 'click' ? 'cta_clicks' : 'views');
        }

        return response()->json(['ok' => true]);
    }

    /** Friday evening to Sunday night of this week (or the one we're in). */
    private function weekend(): array
    {
        $now = now();
        $friday = ($now->isFriday() ? $now->copy() : $now->copy()->next('Friday'))->setTime(17, 0);
        $from = $now->isWeekend() || $now->gte($friday) ? $now->copy() : $friday;

        return [$from, $from->copy()->endOfWeek()];
    }
}
