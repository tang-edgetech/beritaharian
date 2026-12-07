<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Directory\Business;
use App\Models\Site\MarqueeItem;
use App\Services\SettingService;
use App\Services\SiteCache;
use App\Support\Translations;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;

/** The running marquee: add, edit, order, schedule and switch lines on and off. */
class MarqueeController extends Controller
{
    /** GET /admin/marquee?filter[state]=live|scheduled|ended|off&filter[kind]=&filter[q]=&sort=position */
    public function index(Request $request): JsonResponse
    {
        $page = QueryBuilder::for(MarqueeItem::query()->with('business:id,name,slug'))
            ->allowedFilters(
                AllowedFilter::callback('state', fn (Builder $q, $value) => match ($value) {
                    'live' => $q->live(),
                    'scheduled' => $q->where('is_active', true)->where('starts_at', '>', now()),
                    'ended' => $q->where('is_active', true)->where('ends_at', '<=', now()),
                    'off' => $q->where('is_active', false),
                    default => $q,
                }),
                AllowedFilter::callback('kind', fn (Builder $q, $value) => $q->where('kind', $value)),
                AllowedFilter::callback('q', fn (Builder $q, $value) => $q->where(fn (Builder $w) => $w
                    ->where('text', 'like', "%{$value}%")->orWhere('action_value', 'like', "%{$value}%"))),
            )
            ->allowedSorts('position', 'created_at', 'clicks', 'starts_at', 'ends_at')
            ->defaultSort('position')
            ->paginate($this->perPage($request))
            ->withQueryString();

        return response()->json([
            'data' => collect($page->items())->map(fn (MarqueeItem $m) => $this->present($m)),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'per_page' => $page->perPage(), 'total' => $page->total(), 'from' => $page->firstItem(), 'to' => $page->lastItem(),
                'live' => MarqueeItem::live()->count(), 'max_live' => MarqueeItem::MAX_LIVE],
        ]);
    }

    /** GET /admin/marquee/visibility — whether the marquee shows on the public site at all. */
    public function visibility(SettingService $settings): JsonResponse
    {
        return response()->json(['data' => ['enabled' => (bool) $settings->get('general', 'marquee_enabled', true)]]);
    }

    /** PUT /admin/marquee/visibility { enabled } — hide or show the whole marquee; the lines stay as they are. */
    public function setVisibility(Request $request, SettingService $settings): JsonResponse
    {
        $enabled = $request->validate(['enabled' => ['required', 'boolean']])['enabled'];
        if ($settings->update('general', ['marquee_enabled' => (bool) $enabled])) {
            activity('settings')->causedBy($request->user())->event('updated')
                ->withProperties(['group' => 'general', 'attributes' => ['marquee_enabled' => (bool) $enabled]])
                ->log($enabled ? 'Marquee switched on' : 'Marquee switched off');
            app(SiteCache::class)->refresh(['marquee', 'settings']);
        }

        return response()->json([
            'message' => $enabled ? 'The marquee is showing on the public site.' : 'The marquee is hidden from the public site. Your lines are kept.',
            'data' => ['enabled' => (bool) $enabled],
        ]);
    }

    public function show(MarqueeItem $item): JsonResponse
    {
        return response()->json(['data' => $this->present($item->load('business'), true)]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);
        $item = new MarqueeItem(['created_by' => $request->user()->id, 'position' => (int) MarqueeItem::max('position') + 1]);
        $this->fill($item, $data);

        return response()->json(['message' => 'Marquee line added.', 'data' => $this->present($item->load('business'), true)], 201);
    }

    public function update(Request $request, MarqueeItem $item): JsonResponse
    {
        $this->fill($item, $this->validated($request));

        return response()->json(['message' => 'Marquee line saved.', 'data' => $this->present($item->fresh()->load('business'), true)]);
    }

    public function destroy(MarqueeItem $item): JsonResponse
    {
        $item->delete();

        return response()->json(['message' => 'Marquee line deleted.']);
    }

    /** PUT /admin/marquee/order { ids: [] } — running order (urgent lines still run first). */
    public function reorder(Request $request): JsonResponse
    {
        $ids = $request->validate(['ids' => ['required', 'array', 'max:200'], 'ids.*' => ['string']])['ids'];
        DB::transaction(function () use ($ids) {
            foreach (array_values($ids) as $i => $ulid) {
                MarqueeItem::where('ulid', $ulid)->update(['position' => $i + 1]);
            }
        });
        app(SiteCache::class)->refresh(['marquee']);

        return response()->json(['message' => 'New order saved.']);
    }

    /** POST /admin/marquee/bulk { action: on|off|delete, ids[] } */
    public function bulk(Request $request): JsonResponse
    {
        $data = $request->validate(['action' => ['required', Rule::in(['on', 'off', 'delete'])], 'ids' => ['required', 'array', 'max:100'], 'ids.*' => ['string']]);
        $items = MarqueeItem::whereIn('ulid', $data['ids'])->get();
        foreach ($items as $item) {
            $data['action'] === 'delete' ? $item->delete() : $item->update(['is_active' => $data['action'] === 'on']);
        }
        $n = $items->count();
        $done = ['on' => 'switched on', 'off' => 'switched off', 'delete' => 'deleted'][$data['action']];

        return response()->json(['message' => ($n === 1 ? '1 marquee line' : "{$n} marquee lines")." {$done}."]);
    }

    private function validated(Request $request): array
    {
        [$actionRules, $actionMessages] = MarqueeItem::actionRules($request->input('action_type', 'none'));

        return $request->validate([
            'kind' => ['required', Rule::in(MarqueeItem::KINDS)],
            'text' => ['required', 'string', 'max:140'],
            ...$actionRules,
            'business_slug' => ['nullable', 'string', Rule::exists('businesses', 'slug')],
            'is_sponsored' => ['sometimes', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after:starts_at'],
            ...Translations::rules(['text' => 140]),
        ], [
            'text.required' => 'Write the line to show.',
            'text.max' => 'Keep the line to 140 characters so it reads in one glance.',
            ...$actionMessages,
            'ends_at.after' => 'The end must be after the start.',
        ]);
    }

    private function fill(MarqueeItem $item, array $data): void
    {
        $item->setTranslation('text', 'en', $data['text']);
        $item->fill([
            ...MarqueeItem::actionFields($data),
            'kind' => $data['kind'],
            'business_id' => filled($data['business_slug'] ?? null) ? Business::where('slug', $data['business_slug'])->value('id') : null,
            'is_sponsored' => (bool) ($data['is_sponsored'] ?? $item->is_sponsored ?? false),
            'is_active' => (bool) ($data['is_active'] ?? $item->is_active ?? true),
            'starts_at' => $data['starts_at'] ?? null,
            'ends_at' => $data['ends_at'] ?? null,
        ]);
        Translations::apply($item, $data, ['text']);
        $item->save();
    }

    private function present(MarqueeItem $m, bool $full = false): array
    {
        return [
            'id' => $m->ulid,
            'kind' => $m->kind,
            'text' => $m->getTranslation('text', 'en'),
            'action_type' => $m->action_type,
            'action_value' => $m->action_value,
            'action_message' => $m->action_message,
            'href' => $m->href(),
            'business' => $m->business ? ['id' => $m->business->id, 'name' => $m->business->getTranslation('name', 'en'), 'slug' => $m->business->slug] : null,
            'is_sponsored' => $m->is_sponsored,
            'is_active' => $m->is_active,
            'state' => $m->state(),
            'starts_at' => $m->starts_at?->toIso8601String(),
            'ends_at' => $m->ends_at?->toIso8601String(),
            'position' => $m->position,
            'clicks' => $m->clicks,
            'created_at' => $m->created_at?->toIso8601String(),
        ] + ($full ? ['translations' => Translations::present($m, ['text'])] : []);
    }
}
