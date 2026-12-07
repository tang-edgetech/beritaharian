<?php

namespace App\Http\Controllers\Api\Admin;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Models\Directory\Business;
use App\Models\Site\Banner;
use App\Services\MediaService;
use App\Services\SiteCache;
use App\Support\Translations;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;

/** The home page banner slider: add, edit, order, schedule and switch banners on and off. */
class BannerController extends Controller
{
    public function __construct(private MediaService $media) {}

    /** GET /admin/banners?filter[placement]=home|{section}&filter[state]=live|scheduled|ended|off&filter[q]=&sort=position */
    public function index(Request $request): JsonResponse
    {
        $page = QueryBuilder::for(Banner::query()->with(['image', 'business:id,name,slug']))
            ->allowedFilters(
                AllowedFilter::callback('state', fn (Builder $q, $value) => match ($value) {
                    'live' => $q->live(),
                    'scheduled' => $q->where('is_active', true)->where('starts_at', '>', now()),
                    'ended' => $q->where('is_active', true)->where('ends_at', '<=', now()),
                    'off' => $q->where('is_active', false),
                    default => $q,
                }),
                AllowedFilter::callback('placement', fn (Builder $q, $value) => $value === 'home' ? $q->forHome() : ($value === 'sections' ? $q->whereNotNull('section') : $q->forSection((string) $value))),
                AllowedFilter::callback('level', fn (Builder $q, $value) => $q->where('level', $value)),
                AllowedFilter::callback('action', fn (Builder $q, $value) => $q->where('action_type', $value)),
                AllowedFilter::callback('q', fn (Builder $q, $value) => $q->where(fn (Builder $w) => $w
                    ->where('title', 'like', "%{$value}%")->orWhere('subtitle', 'like', "%{$value}%")->orWhere('action_value', 'like', "%{$value}%"))),
            )
            ->allowedSorts('position', 'created_at', 'clicks', 'views', 'starts_at', 'ends_at')
            ->defaultSort('position')
            ->paginate($this->perPage($request))
            ->withQueryString();

        return response()->json([
            'data' => collect($page->items())->map(fn (Banner $b) => $this->present($b)),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'per_page' => $page->perPage(), 'total' => $page->total(), 'from' => $page->firstItem(), 'to' => $page->lastItem(),
                'live' => Banner::live()->count(), 'max_live' => Banner::MAX_LIVE,
                'levels' => collect(Banner::LEVEL_RULES)->map(fn ($rule, $level) => ['live' => Banner::live()->where('level', $level)->count(), 'max' => $rule['max'], 'min_width' => $rule['min'][0], 'min_height' => $rule['min'][1], 'hint' => $rule['hint']])],
        ]);
    }

    public function show(Banner $banner): JsonResponse
    {
        return response()->json(['data' => $this->present($banner->load(['image', 'business']), true)]);
    }

    /** POST /admin/banners (multipart, image required) */
    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request, true);
        $banner = DB::transaction(function () use ($data, $request) {
            $banner = new Banner(['created_by' => $request->user()->id, 'position' => (int) Banner::max('position') + 1]);
            $this->fill($banner, $data, $request);

            return $banner;
        });

        return response()->json(['message' => 'Banner added.', 'data' => $this->present($banner->load('image'), true)], 201);
    }

    /** POST /admin/banners/{banner} (multipart; image optional — sends a new picture) */
    public function update(Request $request, Banner $banner): JsonResponse
    {
        $data = $this->validated($request, false);
        DB::transaction(fn () => $this->fill($banner, $data, $request));

        return response()->json(['message' => 'Banner saved.', 'data' => $this->present($banner->fresh()->load('image'), true)]);
    }

    public function destroy(Banner $banner): JsonResponse
    {
        $image = $banner->image;
        $banner->delete();
        $image?->delete();

        return response()->json(['message' => 'Banner deleted.']);
    }

    /** PUT /admin/banners/order { ids: [] } — slider order, first shows first. */
    public function reorder(Request $request): JsonResponse
    {
        $ids = $request->validate(['ids' => ['required', 'array', 'max:200'], 'ids.*' => ['string']])['ids'];
        DB::transaction(function () use ($ids) {
            foreach (array_values($ids) as $i => $ulid) {
                Banner::where('ulid', $ulid)->update(['position' => $i + 1]);
            }
        });
        app(SiteCache::class)->refresh(['banners']);

        return response()->json(['message' => 'New order saved.']);
    }

    /** POST /admin/banners/bulk { action: on|off|delete, ids[] } */
    public function bulk(Request $request): JsonResponse
    {
        $data = $request->validate(['action' => ['required', Rule::in(['on', 'off', 'delete'])], 'ids' => ['required', 'array', 'max:100'], 'ids.*' => ['string']]);
        $banners = Banner::whereIn('ulid', $data['ids'])->with('image')->get();
        foreach ($banners as $banner) {
            if ($data['action'] === 'delete') {
                $image = $banner->image;
                $banner->delete();
                $image?->delete();
            } else {
                $banner->update(['is_active' => $data['action'] === 'on']);
            }
        }
        $n = $banners->count();
        $done = ['on' => 'switched on', 'off' => 'switched off', 'delete' => 'deleted'][$data['action']];

        return response()->json(['message' => ($n === 1 ? '1 banner' : "{$n} banners")." {$done}."]);
    }

    private function validated(Request $request, bool $creating): array
    {
        $level = in_array($request->input('level'), Banner::LEVELS, true) ? $request->input('level') : 'premium';
        $pinned = $request->filled('section');
        [$minW, $minH] = $pinned ? Banner::SECTION_MIN : Banner::LEVEL_RULES[$level]['min'];
        $best = $pinned ? '1200 × 675' : Banner::LEVEL_RULES[$level]['hint'];
        [$actionRules, $actionMessages] = Banner::actionRules($request->input('action_type', 'link'));

        return $request->validate([
            'level' => ['sometimes', Rule::in(Banner::LEVELS)],
            // a news section slug pins it to that section instead of the home page
            'section' => ['nullable', 'string', Rule::exists('categories', 'slug')],
            'business_slug' => ['nullable', 'string', Rule::exists('businesses', 'slug')],
            'title' => ['required', 'string', 'max:90'],
            'subtitle' => ['nullable', 'string', 'max:160'],
            'button_label' => ['nullable', 'string', 'max:30'],
            ...$actionRules,
            'is_sponsored' => ['sometimes', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after:starts_at'],
            'image' => [$creating ? 'required' : 'nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:8192', "dimensions:min_width={$minW},min_height={$minH}"],
            ...Translations::rules(['title' => 90, 'subtitle' => 160, 'button_label' => 30]),
        ], [
            'image.required' => 'Please add a picture for the banner.',
            'image.mimes' => 'Please use a JPG, PNG or WebP picture.',
            'image.max' => 'The picture is over 8 MB. Please use a smaller one.',
            'image.dimensions' => "The picture is too small. Use one at least {$minW} × {$minH} pixels ({$best} looks best).",
            'section.exists' => 'Choose one of the news sections.',
            ...$actionMessages,
            'ends_at.after' => 'The end must be after the start.',
        ]);
    }

    private function fill(Banner $banner, array $data, Request $request): void
    {
        $banner->setTranslation('title', 'en', $data['title']);
        $banner->setTranslation('subtitle', 'en', $data['subtitle'] ?? '');
        $banner->setTranslation('button_label', 'en', $data['button_label'] ?? '');
        $banner->fill([
            ...Banner::actionFields($data),
            'level' => $data['level'] ?? $banner->level ?? 'premium',
            'section' => array_key_exists('section', $data) ? ($data['section'] ?: null) : $banner->section,
            'business_id' => filled($data['business_slug'] ?? null) ? Business::where('slug', $data['business_slug'])->value('id') : null,
            'is_sponsored' => (bool) ($data['is_sponsored'] ?? $banner->is_sponsored ?? false),
            'is_active' => (bool) ($data['is_active'] ?? $banner->is_active ?? true),
            'starts_at' => $data['starts_at'] ?? null,
            'ends_at' => $data['ends_at'] ?? null,
        ]);
        Translations::apply($banner, $data, ['title', 'subtitle', 'button_label']);

        $old = null;
        if ($request->hasFile('image')) {
            $old = $banner->image;
            $media = $this->media->storeImage($request->file('image'), 'banner', $request->user(), ['alt' => $data['title']]);
            $banner->image_id = $media->id;
        } elseif (! $banner->exists) {
            throw new FriendlyException('Please add a picture for the banner.', 'NO_IMAGE');
        }
        $banner->save();
        $old?->delete();
    }

    private function present(Banner $b, bool $full = false): array
    {
        return [
            'id' => $b->ulid,
            'level' => $b->level,
            'section' => $b->section,
            'business' => $b->business ? ['id' => $b->business->id, 'name' => $b->business->getTranslation('name', 'en'), 'slug' => $b->business->slug] : null,
            'title' => $b->getTranslation('title', 'en'),
            'subtitle' => $b->getTranslation('subtitle', 'en', false) ?: null,
            'button_label' => $b->getTranslation('button_label', 'en', false) ?: null,
            'image' => $b->image?->toPublic(),
            'action_type' => $b->action_type,
            'action_value' => $b->action_value,
            'action_message' => $b->action_message,
            'href' => $b->href(),
            'is_sponsored' => $b->is_sponsored,
            'is_active' => $b->is_active,
            'state' => $b->state(),
            'starts_at' => $b->starts_at?->toIso8601String(),
            'ends_at' => $b->ends_at?->toIso8601String(),
            'position' => $b->position,
            'clicks' => $b->clicks,
            'views' => $b->views,
            'created_at' => $b->created_at?->toIso8601String(),
        ] + ($full ? ['translations' => Translations::present($b, ['title', 'subtitle', 'button_label'])] : []);
    }
}
