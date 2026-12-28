<?php

namespace App\Http\Controllers\Api\Admin;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Models\Directory\Business;
use App\Models\Site\Popup;
use App\Services\MediaService;
use App\Support\Translations;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;

/** Landing popups: add, edit, copy, schedule and switch them on and off. */
class PopupController extends Controller
{
    public function __construct(private MediaService $media) {}

    /** GET /admin/popups?filter[state]=live|scheduled|ended|off&filter[trigger]=&filter[q]=&sort=-priority */
    public function index(Request $request): JsonResponse
    {
        $page = QueryBuilder::for(Popup::query()->with(['image', 'business:id,name,slug']))
            ->allowedFilters(
                AllowedFilter::callback('state', fn (Builder $q, $value) => match ($value) {
                    'live' => $q->live(),
                    'scheduled' => $q->where('is_active', true)->where('starts_at', '>', now()),
                    'ended' => $q->where('is_active', true)->where('ends_at', '<=', now()),
                    'off' => $q->where('is_active', false),
                    default => $q,
                }),
                AllowedFilter::callback('trigger', fn (Builder $q, $value) => $q->where('settings->trigger', (string) $value)),
                AllowedFilter::callback('q', fn (Builder $q, $value) => $q->where(fn (Builder $w) => $w
                    ->where('name', 'like', "%{$value}%")->orWhere('title', 'like', "%{$value}%")->orWhere('action_value', 'like', "%{$value}%"))),
            )
            ->allowedSorts('priority', 'created_at', 'clicks', 'views', 'closes', 'starts_at', 'ends_at', 'name')
            ->defaultSort('-priority')
            ->paginate($this->perPage($request))
            ->withQueryString();

        return response()->json([
            'data' => collect($page->items())->map(fn (Popup $p) => $this->present($p)),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'per_page' => $page->perPage(), 'total' => $page->total(), 'from' => $page->firstItem(), 'to' => $page->lastItem(), 'live' => Popup::live()->count()],
        ]);
    }

    public function show(Popup $popup): JsonResponse
    {
        return response()->json(['data' => $this->present($popup->load(['image', 'business']), true)]);
    }

    /** POST /admin/popups (multipart) */
    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);
        $popup = DB::transaction(function () use ($data, $request) {
            $popup = new Popup(['created_by' => $request->user()->id]);
            $this->fill($popup, $data, $request);

            return $popup;
        });

        return response()->json(['message' => 'Popup added.', 'data' => $this->present($popup->load('image'), true)], 201);
    }

    /** POST /admin/popups/{popup} (multipart; a new picture is optional) */
    public function update(Request $request, Popup $popup): JsonResponse
    {
        $data = $this->validated($request);
        DB::transaction(fn () => $this->fill($popup, $data, $request));

        return response()->json(['message' => 'Popup saved.', 'data' => $this->present($popup->fresh()->load('image'), true)]);
    }

    /** POST /admin/popups/{popup}/copy — a switched-off copy to start a new campaign from (same picture). */
    public function copy(Request $request, Popup $popup): JsonResponse
    {
        $copy = $popup->replicate(['ulid', 'views', 'clicks', 'closes']);
        $copy->name = mb_substr('Copy of '.$popup->name, 0, 120);
        $copy->is_active = false;
        $copy->created_by = $request->user()->id;
        if ($popup->image) {
            $image = $popup->image->replicate();
            $image->save();
            $copy->image_id = $image->id;
        }
        $copy->save();

        return response()->json(['message' => 'Copy made. It is switched off until you are ready.', 'data' => $this->present($copy->load('image'), true)], 201);
    }

    public function destroy(Popup $popup): JsonResponse
    {
        $this->deleteWithImage($popup);

        return response()->json(['message' => 'Popup deleted.']);
    }

    /** POST /admin/popups/bulk { action: on|off|delete|reset, ids[] } */
    public function bulk(Request $request): JsonResponse
    {
        $data = $request->validate(['action' => ['required', Rule::in(['on', 'off', 'delete', 'reset'])], 'ids' => ['required', 'array', 'max:100'], 'ids.*' => ['string']]);
        $popups = Popup::whereIn('ulid', $data['ids'])->with('image')->get();
        foreach ($popups as $popup) {
            match ($data['action']) {
                'delete' => $this->deleteWithImage($popup),
                'reset' => Popup::whereKey($popup->id)->update(['views' => 0, 'clicks' => 0, 'closes' => 0]),
                default => $popup->update(['is_active' => $data['action'] === 'on']),
            };
        }
        $n = $popups->count();
        $done = ['on' => 'switched on', 'off' => 'switched off', 'delete' => 'deleted', 'reset' => 'counted from zero again'][$data['action']];

        return response()->json(['message' => ($n === 1 ? '1 popup' : "{$n} popups")." {$done}."]);
    }

    private function deleteWithImage(Popup $popup): void
    {
        $image = $popup->image;
        $popup->delete();
        $image?->delete();
    }

    private function validated(Request $request): array
    {
        // the admin form sends every setting as one JSON field, so emptied lists (no pages, no languages) arrive too
        if ($request->filled('settings_json')) {
            $decoded = json_decode((string) $request->input('settings_json'), true);
            $request->merge(['settings' => is_array($decoded) ? $decoded : []]);
        }
        [$minW, $minH] = Popup::IMAGE_MIN;
        [$actionRules, $actionMessages] = Popup::actionRules($request->input('action_type', 'link'));

        return $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'title' => ['nullable', 'string', 'max:90'],
            'body' => ['nullable', 'string', 'max:400'],
            'button_label' => ['nullable', 'string', 'max:30'],
            ...$actionRules,
            'business_slug' => ['nullable', 'string', Rule::exists('businesses', 'slug')],
            'is_sponsored' => ['sometimes', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after:starts_at'],
            'priority' => ['sometimes', 'integer', 'between:0,1000'],
            'remove_image' => ['sometimes', 'boolean'],
            'image' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,gif', 'max:8192', "dimensions:min_width={$minW},min_height={$minH}"],
            ...Popup::settingsRules(),
            ...Translations::rules(['title' => 90, 'body' => 400, 'button_label' => 30]),
        ], [
            'name.required' => 'Give the popup a name, so staff can find it.',
            'image.mimes' => 'Please use a JPG, PNG, WebP or GIF picture.',
            'image.max' => 'The picture is over 8 MB. Please use a smaller one.',
            'image.dimensions' => "The picture is too small. Use one at least {$minW} × {$minH} pixels.",
            'ends_at.after' => 'The end must be after the start.',
            ...$actionMessages,
            ...Popup::SETTINGS_MESSAGES,
        ]);
    }

    private function fill(Popup $popup, array $data, Request $request): void
    {
        $settings = Popup::normalise([...($popup->settings ?? []), ...($data['settings'] ?? [])]);
        $popup->name = $data['name'];
        foreach (['title', 'body', 'button_label'] as $field) {
            $popup->setTranslation($field, 'en', $data[$field] ?? '');
        }
        $popup->fill([
            ...Popup::actionFields($data),
            'business_id' => filled($data['business_slug'] ?? null) ? Business::where('slug', $data['business_slug'])->value('id') : null,
            'is_sponsored' => (bool) ($data['is_sponsored'] ?? $popup->is_sponsored ?? false),
            'is_active' => (bool) ($data['is_active'] ?? $popup->is_active ?? true),
            'starts_at' => $data['starts_at'] ?? null,
            'ends_at' => $data['ends_at'] ?? null,
            'priority' => (int) ($data['priority'] ?? $popup->priority ?? 0),
            'settings' => $settings,
        ]);
        Translations::apply($popup, $data, ['title', 'body', 'button_label']);

        $old = null;
        if ($request->hasFile('image')) {
            $old = $popup->image;
            $media = $this->media->storeImage($request->file('image'), 'popup', $request->user(), ['alt' => $data['title'] ?? $data['name']]);
            $popup->image_id = $media->id;
        } elseif ($request->boolean('remove_image')) {
            $old = $popup->image;
            $popup->image_id = null;
        }

        $hasImage = (bool) $popup->image_id;
        if (! $hasImage && in_array($settings['layout'], ['image', 'image_top', 'image_left'], true)) {
            throw new FriendlyException($settings['layout'] === 'image' ? 'A picture-only popup needs a picture.' : 'Add a picture, or choose the “Words Only” layout.', 'NO_IMAGE');
        }
        if ($settings['layout'] !== 'image' && trim((string) ($data['title'] ?? '')) === '' && trim((string) ($data['body'] ?? '')) === '') {
            throw new FriendlyException('Add a title or a message, or choose the “Picture Only” layout.', 'NO_WORDS');
        }

        $popup->save();
        $old?->delete();
    }

    private function present(Popup $p, bool $full = false): array
    {
        return [
            'id' => $p->ulid,
            'name' => $p->name,
            'business' => $p->business ? ['id' => $p->business->id, 'name' => $p->business->getTranslation('name', 'en'), 'slug' => $p->business->slug] : null,
            'title' => $p->getTranslation('title', 'en', false) ?: null,
            'body' => $p->getTranslation('body', 'en', false) ?: null,
            'button_label' => $p->getTranslation('button_label', 'en', false) ?: null,
            'image' => $p->image?->toPublic(),
            'action_type' => $p->action_type,
            'action_value' => $p->action_value,
            'action_message' => $p->action_message,
            'href' => $p->href(),
            'is_sponsored' => $p->is_sponsored,
            'is_active' => $p->is_active,
            'state' => $p->state(),
            'starts_at' => $p->starts_at?->toIso8601String(),
            'ends_at' => $p->ends_at?->toIso8601String(),
            'priority' => $p->priority,
            'settings' => $p->options(),
            'views' => $p->views,
            'clicks' => $p->clicks,
            'closes' => $p->closes,
            'created_at' => $p->created_at?->toIso8601String(),
        ] + ($full ? ['translations' => Translations::present($p, ['title', 'body', 'button_label'])] : []);
    }
}
