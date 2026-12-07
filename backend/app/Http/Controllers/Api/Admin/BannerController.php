<?php

namespace App\Http\Controllers\Api\Admin;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Models\Site\Banner;
use App\Services\MediaService;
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

    /** GET /admin/banners?filter[state]=live|scheduled|ended|off&filter[q]=&sort=position */
    public function index(Request $request): JsonResponse
    {
        $page = QueryBuilder::for(Banner::query()->with('image'))
            ->allowedFilters(
                AllowedFilter::callback('state', fn (Builder $q, $value) => match ($value) {
                    'live' => $q->live(),
                    'scheduled' => $q->where('is_active', true)->where('starts_at', '>', now()),
                    'ended' => $q->where('is_active', true)->where('ends_at', '<=', now()),
                    'off' => $q->where('is_active', false),
                    default => $q,
                }),
                AllowedFilter::callback('action', fn (Builder $q, $value) => $q->where('action_type', $value)),
                AllowedFilter::callback('q', fn (Builder $q, $value) => $q->where(fn (Builder $w) => $w
                    ->where('title', 'like', "%{$value}%")->orWhere('subtitle', 'like', "%{$value}%")->orWhere('action_value', 'like', "%{$value}%"))),
            )
            ->allowedSorts('position', 'created_at', 'clicks', 'starts_at', 'ends_at')
            ->defaultSort('position')
            ->paginate($this->perPage($request))
            ->withQueryString();

        return response()->json([
            'data' => collect($page->items())->map(fn (Banner $b) => $this->present($b)),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'per_page' => $page->perPage(), 'total' => $page->total(), 'from' => $page->firstItem(), 'to' => $page->lastItem(),
                'live' => Banner::live()->count(), 'max_live' => Banner::MAX_LIVE],
        ]);
    }

    public function show(Banner $banner): JsonResponse
    {
        return response()->json(['data' => $this->present($banner->load('image'), true)]);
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
        app(\App\Services\SiteCache::class)->refresh(['banners']);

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
        $type = $request->input('action_type', 'link');
        $valueRules = match ($type) {
            'link' => ['required', 'string', 'max:500', 'regex:#^(/[^\s]*|https?://[^\s]+)$#i'],
            'new_tab' => ['required', 'string', 'max:500', 'regex:#^https?://[^\s]+$#i'],
            'whatsapp' => ['required', 'string', 'max:30', 'regex:/^\+?[0-9][0-9 \-]{7,20}$/'],
            'email' => ['required', 'email', 'max:200'],
            default => ['nullable', 'string', 'max:500'],
        };

        return $request->validate([
            'title' => ['required', 'string', 'max:90'],
            'subtitle' => ['nullable', 'string', 'max:160'],
            'button_label' => ['nullable', 'string', 'max:30'],
            'action_type' => ['required', Rule::in(Banner::ACTIONS)],
            'action_value' => $valueRules,
            'action_message' => ['nullable', 'string', 'max:300'],
            'is_sponsored' => ['sometimes', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after:starts_at'],
            'image' => [$creating ? 'required' : 'nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:8192', 'dimensions:min_width=1200,min_height=400'],
            ...Translations::rules(['title' => 90, 'subtitle' => 160, 'button_label' => 30]),
        ], [
            'image.required' => 'Please add a picture for the banner.',
            'image.mimes' => 'Please use a JPG, PNG or WebP picture.',
            'image.max' => 'The picture is over 8 MB. Please use a smaller one.',
            'image.dimensions' => 'The picture is too small. Use one at least 1200 × 400 pixels (1920 × 800 looks best).',
            'action_value.required' => match ($type) {
                'whatsapp' => 'Add the WhatsApp number to chat with.',
                'email' => 'Add the e-mail address to write to.',
                default => 'Add where the banner should go.',
            },
            'action_value.regex' => match ($type) {
                'whatsapp' => 'That doesn’t look like a phone number. Use digits, e.g. 012-345 6789.',
                'new_tab' => 'Use a full web address starting with https://',
                default => 'Use a page on this site (starting with /) or a full web address starting with https://',
            },
            'action_value.email' => 'That doesn’t look like an e-mail address.',
            'ends_at.after' => 'The end must be after the start.',
        ]);
    }

    private function fill(Banner $banner, array $data, Request $request): void
    {
        $banner->setTranslation('title', 'en', $data['title']);
        $banner->setTranslation('subtitle', 'en', $data['subtitle'] ?? '');
        $banner->setTranslation('button_label', 'en', $data['button_label'] ?? '');
        $banner->fill([
            'action_type' => $data['action_type'],
            'action_value' => $data['action_type'] === 'none' ? null : ($data['action_value'] ?? null),
            'action_message' => in_array($data['action_type'], ['whatsapp', 'email'], true) ? ($data['action_message'] ?? null) : null,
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
            'created_at' => $b->created_at?->toIso8601String(),
        ] + ($full ? ['translations' => Translations::present($b, ['title', 'subtitle', 'button_label'])] : []);
    }
}
