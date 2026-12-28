<?php

namespace App\Http\Controllers\Api\Admin;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Models\Events\Event;
use App\Services\Events\EventService;
use App\Services\MediaService;
use App\Support\Translations;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;

/** Events: write and publish them, and check the ones businesses send in. */
class EventController extends Controller
{
    public function __construct(private EventService $events) {}

    /** GET /admin/events?filter[status]=&filter[when]=upcoming|past&filter[kind]=&filter[q]=&sort=starts_at */
    public function index(Request $request): JsonResponse
    {
        $page = QueryBuilder::for(Event::query()->with(['cover', 'business:id,name,slug', 'area', 'submitter:id,name']))
            ->allowedFilters(
                AllowedFilter::exact('status'),
                AllowedFilter::exact('kind'),
                AllowedFilter::callback('when', fn (Builder $q, $value) => match ($value) {
                    'upcoming' => $q->upcoming(),
                    'past' => $q->past(),
                    default => $q,
                }),
                AllowedFilter::callback('featured', fn (Builder $q, $value) => $q->where('is_featured', filter_var($value, FILTER_VALIDATE_BOOL))),
                AllowedFilter::callback('q', fn (Builder $q, $value) => $q->where(fn (Builder $w) => $w
                    ->where('title', 'like', "%{$value}%")->orWhere('venue_name', 'like', "%{$value}%")->orWhere('organiser_name', 'like', "%{$value}%")
                    ->orWhereHas('business', fn (Builder $b) => $b->where('name', 'like', "%{$value}%")))),
            )
            ->allowedSorts('starts_at', 'created_at', 'updated_at', 'views', 'cta_clicks', 'title')
            ->defaultSort('-updated_at')
            ->paginate($this->perPage($request))
            ->withQueryString();

        return response()->json([
            'data' => collect($page->items())->map(fn (Event $e) => $this->present($e)),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'per_page' => $page->perPage(), 'total' => $page->total(), 'from' => $page->firstItem(), 'to' => $page->lastItem(), 'pending' => Event::where('status', Event::PENDING)->count()],
        ]);
    }

    public function show(Event $event): JsonResponse
    {
        return response()->json(['data' => $this->present($event->load(['cover', 'business', 'area', 'ctaArticle.category', 'submitter', 'reviewer']), true)]);
    }

    /** POST /admin/events (multipart: data_json + cover?) */
    public function store(Request $request): JsonResponse
    {
        $data = $this->events->validate($request, true);
        $event = $this->events->save(new Event(['status' => Event::DRAFT]), $data, $request, $request->user());

        return response()->json(['message' => $event->status === Event::PUBLISHED ? 'Event published.' : 'Event saved as a draft.', 'data' => $this->present($event->fresh()->load(['cover', 'business', 'area', 'ctaArticle']), true)], 201);
    }

    /** POST /admin/events/{event} (multipart) */
    public function update(Request $request, Event $event): JsonResponse
    {
        $data = $this->events->validate($request, true);
        $this->events->save($event, $data, $request, $request->user());

        return response()->json(['message' => 'Event saved.', 'data' => $this->present($event->fresh()->load(['cover', 'business', 'area', 'ctaArticle']), true)]);
    }

    /** POST /admin/events/{event}/review { decision: publish|reject, note? } — for events businesses send in. */
    public function review(Request $request, Event $event): JsonResponse
    {
        $data = $request->validate([
            'decision' => ['required', Rule::in(['publish', 'reject'])],
            'note' => ['nullable', 'required_if:decision,reject', 'string', 'max:1000'],
        ], ['note.required_if' => 'Tell the business what to change, so they can fix it and send it again.']);
        if ($event->status !== Event::PENDING) {
            throw new FriendlyException('This event is no longer waiting for a check.', 'NOT_PENDING');
        }
        $this->events->moveTo($event, $data['decision'] === 'publish' ? Event::PUBLISHED : Event::REJECTED, $request->user(), $data['note'] ?? null);
        $event->save();

        return response()->json(['message' => $data['decision'] === 'publish' ? 'Event published. The business can see it is live.' : 'Sent back to the business with your note.']);
    }

    public function destroy(Event $event): JsonResponse
    {
        $this->events->delete($event);

        return response()->json(['message' => 'Event deleted.']);
    }

    /** POST /admin/events/bulk { action: publish|draft|feature|unfeature|delete, ids[] } */
    public function bulk(Request $request): JsonResponse
    {
        $data = $request->validate(['action' => ['required', Rule::in(['publish', 'draft', 'feature', 'unfeature', 'delete'])], 'ids' => ['required', 'array', 'max:100'], 'ids.*' => ['string']]);
        $events = Event::whereIn('ulid', $data['ids'])->with('cover')->get();
        foreach ($events as $event) {
            match ($data['action']) {
                'delete' => $this->events->delete($event),
                'feature', 'unfeature' => $event->update(['is_featured' => $data['action'] === 'feature']),
                default => (function () use ($event, $data, $request) {
                    $this->events->moveTo($event, $data['action'] === 'publish' ? Event::PUBLISHED : Event::DRAFT, $request->user());
                    $event->save();
                })(),
            };
        }
        $n = $events->count();
        $done = ['publish' => 'published', 'draft' => 'taken down to drafts', 'feature' => 'featured', 'unfeature' => 'no longer featured', 'delete' => 'deleted'][$data['action']];

        return response()->json(['message' => ($n === 1 ? '1 event' : "{$n} events")." {$done}."]);
    }

    /** POST /admin/events/media (multipart: image) — a picture inside the write-up. */
    public function upload(Request $request, MediaService $media): JsonResponse
    {
        $data = $request->validate([
            'image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:10240', 'dimensions:min_width=400'],
            'alt' => ['nullable', 'string', 'max:200'],
        ], [
            'image.max' => 'The picture must be smaller than 10 MB.',
            'image.dimensions' => 'The picture is too small. Use one at least 400 pixels wide.',
            'image.mimes' => 'Please use a JPG, PNG or WebP picture.',
        ]);
        $item = $media->storeImage($request->file('image'), 'inline', $request->user(), ['alt' => $data['alt'] ?? '']);

        return response()->json(['message' => 'Picture uploaded.', 'data' => $item->toPublic()], 201);
    }

    private function present(Event $e, bool $full = false): array
    {
        $out = [
            'id' => $e->ulid,
            'slug' => $e->slug,
            'title' => $e->getTranslation('title', 'en'),
            'kind' => $e->kind,
            'status' => $e->status,
            'is_featured' => $e->is_featured,
            'is_over' => $e->isOver(),
            'starts_at' => $e->starts_at?->toIso8601String(),
            'ends_at' => $e->ends_at?->toIso8601String(),
            'deadline_at' => $e->deadline_at?->toIso8601String(),
            'venue_name' => $e->venue_name,
            'area' => $e->area ? ['slug' => $e->area->slug, 'name' => $e->area->getTranslation('name', 'en')] : null,
            'business' => $e->business ? ['slug' => $e->business->slug, 'name' => $e->business->displayName()] : null,
            'organiser_name' => $e->organiser_name,
            'cover' => $e->cover?->toPublic(),
            'submitted_by' => $e->submitter ? ['name' => $e->submitter->name, 'is_staff' => $e->submitter->can('events.manage')] : null,
            'views' => $e->views,
            'cta_clicks' => $e->cta_clicks,
            'updated_at' => $e->updated_at?->toIso8601String(),
        ];
        if (! $full) {
            return $out;
        }

        return $out + [
            'excerpt' => $e->getTranslation('excerpt', 'en', false) ?: null,
            'body' => $e->getTranslation('body', 'en', false) ?: null,
            'is_all_day' => $e->is_all_day,
            'schedule_note' => $e->schedule_note,
            'address' => $e->address,
            'latitude' => $e->latitude,
            'longitude' => $e->longitude,
            'price_type' => $e->price_type,
            'price_text' => $e->price_text,
            'cta_kind' => $e->cta_kind,
            'cta_label' => $e->cta_label,
            'cta_url' => $e->cta_url,
            'cta_article' => $e->ctaArticle ? ['slug' => $e->ctaArticle->slug, 'title' => $e->ctaArticle->getTranslation('title', 'en')] : null,
            'review_note' => $e->review_note,
            'reviewer' => $e->reviewer?->name,
            'published_at' => $e->published_at?->toIso8601String(),
            'translations' => collect(Translations::locales())->mapWithKeys(fn ($l) => [$l => [
                'title' => $e->getTranslation('title', $l, false) ?: null,
                'excerpt' => $e->getTranslation('excerpt', $l, false) ?: null,
                'body' => $e->getTranslation('body', $l, false) ?: null,
            ]])->all(),
        ];
    }
}
