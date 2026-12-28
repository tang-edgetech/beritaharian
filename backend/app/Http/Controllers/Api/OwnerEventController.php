<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Models\Directory\Business;
use App\Models\Events\Event;
use App\Services\Events\EventService;
use App\Support\RichText;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** My Business: a business sends in its events. An editor checks each one before readers see it. */
class OwnerEventController extends Controller
{
    public function __construct(private EventService $events) {}

    /** GET /me/businesses/{business}/events */
    public function index(Request $request, Business $business): JsonResponse
    {
        $this->ensureManager($request, $business);
        $events = Event::where('business_id', $business->id)->with(['cover', 'area'])->orderByDesc('starts_at')->limit(100)->get();

        return response()->json(['data' => $events->map(fn (Event $e) => $this->present($e))]);
    }

    public function show(Request $request, Business $business, Event $event): JsonResponse
    {
        $this->ensureOwn($request, $business, $event);

        return response()->json(['data' => $this->present($event->load(['cover', 'area']), true)]);
    }

    /** POST /me/businesses/{business}/events (multipart: data_json + cover?) */
    public function store(Request $request, Business $business): JsonResponse
    {
        $this->ensureManager($request, $business);
        if ($business->status !== Business::ACTIVE) {
            throw new FriendlyException('Your business page needs to be live before you can send in events.', 'NOT_LIVE');
        }
        if (Event::where('business_id', $business->id)->where('status', Event::PENDING)->count() >= 10) {
            throw new FriendlyException('You have 10 events waiting for a check. Please wait for those before sending more.', 'TOO_MANY');
        }
        $data = $this->events->validate($request, false);
        $event = $this->events->save(new Event, $data, $request, $request->user(), $business);

        return response()->json(['message' => 'Sent. Our team checks events within a working day, then it goes live.', 'data' => $this->present($event->fresh()->load(['cover', 'area']), true)], 201);
    }

    /** POST /me/businesses/{business}/events/{event} — any change is checked again. */
    public function update(Request $request, Business $business, Event $event): JsonResponse
    {
        $this->ensureOwn($request, $business, $event);
        $wasLive = $event->status === Event::PUBLISHED;
        $data = $this->events->validate($request, false);
        $this->events->save($event, $data, $request, $request->user(), $business);

        return response()->json([
            'message' => $wasLive ? 'Changes sent. The event is hidden until our team checks them, usually within a working day.' : 'Changes sent for a check.',
            'data' => $this->present($event->fresh()->load(['cover', 'area']), true),
        ]);
    }

    public function destroy(Request $request, Business $business, Event $event): JsonResponse
    {
        $this->ensureOwn($request, $business, $event);
        $this->events->delete($event);

        return response()->json(['message' => 'Event deleted.']);
    }

    private function ensureManager(Request $request, Business $business): void
    {
        if (! $business->isManagedBy($request->user())) {
            throw new FriendlyException('Only the people who manage this place can open this page.', 'NOT_MANAGER', 403);
        }
    }

    private function ensureOwn(Request $request, Business $business, Event $event): void
    {
        $this->ensureManager($request, $business);
        if ($event->business_id !== $business->id) {
            throw new FriendlyException('That event belongs to another business.', 'NOT_FOUND', 404);
        }
    }

    private function present(Event $e, bool $full = false): array
    {
        $out = [
            'id' => $e->ulid,
            'slug' => $e->slug,
            'title' => $e->getTranslation('title', 'en'),
            'kind' => $e->kind,
            'status' => $e->status,
            'review_note' => $e->review_note,
            'is_over' => $e->isOver(),
            'starts_at' => $e->starts_at?->toIso8601String(),
            'ends_at' => $e->ends_at?->toIso8601String(),
            'venue_name' => $e->venue_name,
            'cover' => $e->cover?->toPublic(),
            'views' => $e->views,
            'cta_clicks' => $e->cta_clicks,
        ];

        return $full ? $out + [
            'excerpt' => $e->getTranslation('excerpt', 'en', false) ?: null,
            'body_text' => collect(($e->getTranslation('body', 'en', false) ?: [])['content'] ?? [])->map(fn ($node) => is_array($node) ? RichText::toText($node) : '')->filter()->implode("\n\n"),
            'is_all_day' => $e->is_all_day,
            'schedule_note' => $e->schedule_note,
            'deadline_at' => $e->deadline_at?->toIso8601String(),
            'address' => $e->address,
            'latitude' => $e->latitude,
            'longitude' => $e->longitude,
            'area' => $e->area?->slug,
            'price_type' => $e->price_type,
            'price_text' => $e->price_text,
            'cta_kind' => $e->cta_kind,
            'cta_label' => $e->cta_label,
            'cta_url' => $e->cta_url,
        ] : $out;
    }
}
