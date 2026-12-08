<?php

namespace App\Http\Controllers\Api\Admin\Directory;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Http\Resources\Site\SitePresent;
use App\Models\Directory\Business;
use App\Models\Media;
use App\Models\Site\BusinessSite;
use App\Services\Sites\SiteService;
use App\Services\Sites\SiteStats;
use App\Support\SiteSections;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;

/** Business websites for staff: review, publish, pause, and build them for clients who send their details. */
class SiteController extends Controller
{
    public function __construct(private SiteService $sites) {}

    /** GET /admin/directory/sites?filter[state]=in_review|live|draft|rejected|suspended&filter[template]=&filter[q]=&sort=-submitted_at */
    public function index(Request $request): JsonResponse
    {
        $page = QueryBuilder::for(BusinessSite::query()->with(['business', 'template', 'submitter', 'reviewer']))
            ->allowedFilters(
                AllowedFilter::callback('state', fn (Builder $q, $value) => match ($value) {
                    'in_review' => $q->where('review', BusinessSite::REVIEW_PENDING),
                    'live' => $q->where('status', BusinessSite::LIVE),
                    'draft' => $q->where('status', BusinessSite::DRAFT)->where('review', '!=', BusinessSite::REVIEW_PENDING),
                    'rejected' => $q->where('review', BusinessSite::REVIEW_REJECTED),
                    'suspended' => $q->where('status', BusinessSite::SUSPENDED),
                    'custom' => $q->where('is_custom', true),
                    default => $q,
                }),
                AllowedFilter::callback('template', fn (Builder $q, $value) => $q->whereHas('template', fn (Builder $t) => $t->where('key', $value))),
                AllowedFilter::callback('q', fn (Builder $q, $value) => $q->whereHas('business', fn (Builder $b) => $b
                    ->where('name', 'like', "%{$value}%")->orWhere('slug', 'like', "%{$value}%"))),
            )
            ->allowedSorts('submitted_at', 'published_at', 'updated_at', 'views', 'created_at')
            ->defaultSort('-updated_at')
            ->paginate($this->perPage($request))
            ->withQueryString();

        return response()->json([
            'data' => collect($page->items())->map(fn (BusinessSite $s) => SitePresent::site($s, true)),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'per_page' => $page->perPage(), 'total' => $page->total(), 'from' => $page->firstItem(), 'to' => $page->lastItem(),
                'in_review' => BusinessSite::where('review', BusinessSite::REVIEW_PENDING)->count()],
        ]);
    }

    public function show(BusinessSite $site): JsonResponse
    {
        $site->load(['business', 'template', 'submitter', 'reviewer']);

        // photos used by any copy (draft, waiting, live), so the review screen can show them
        $ids = array_unique(array_merge(...array_map(fn ($copy) => SiteSections::imageIds($copy['sections'] ?? []), [$site->draft ?? [], $site->pending ?? [], $site->published ?? []])));
        $media = Media::whereIn('ulid', $ids)->get()->mapWithKeys(fn (Media $m) => [$m->ulid => $m->toPublic()]);

        return response()->json([
            'data' => SitePresent::site($site, true) + ['problems' => $this->sites->problems($site), 'media' => (object) $media->all()],
            'schema' => SitePresent::schema(),
        ]);
    }

    /** GET /admin/directory/sites/{site}/stats?days=7|30|90: visits, taps and sections by day. */
    public function stats(Request $request, BusinessSite $site, SiteStats $stats): JsonResponse
    {
        $days = in_array((int) $request->query('days'), [7, 30, 90], true) ? (int) $request->query('days') : 30;

        return response()->json(['data' => $stats->summary($site, $days)]);
    }

    /** POST /admin/directory/sites { business_slug, template, color?, sections?, is_custom?, publish? } — build one for a client. */
    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request, true);
        $business = Business::where('slug', $data['business_slug'])->firstOrFail();
        if ($business->site) {
            throw new FriendlyException('This business already has a website. Open it from the list to edit it.', 'SITE_EXISTS');
        }
        $site = $this->saveAndMaybePublish($request, $business, $data);

        return response()->json(['message' => ! empty($data['publish']) ? 'Website created and published.' : 'Website created as a draft.', 'data' => SitePresent::site($site, true)], 201);
    }

    /** PUT /admin/directory/sites/{site} — staff edit the draft; with publish: true it goes live straight away. */
    public function update(Request $request, BusinessSite $site): JsonResponse
    {
        $data = $this->validated($request);
        $site = $this->saveAndMaybePublish($request, $site->business, $data);

        return response()->json(['message' => ! empty($data['publish']) ? 'Saved and published.' : 'Draft saved.', 'data' => SitePresent::site($site, true)]);
    }

    /** POST /admin/directory/sites/{site}/approve */
    public function approve(Request $request, BusinessSite $site): JsonResponse
    {
        $this->sites->approve($site->load('template'), $request->user());

        return response()->json(['message' => 'Published. The owner’s website is live.', 'data' => SitePresent::site($site->fresh(['business', 'template']), true)]);
    }

    /** POST /admin/directory/sites/{site}/reject { note } */
    public function reject(Request $request, BusinessSite $site): JsonResponse
    {
        $note = $this->note($request, 'Tell the owner what to change.');
        $this->sites->reject($site, $request->user(), $note);

        return response()->json(['message' => 'Sent back to the owner with your note.', 'data' => SitePresent::site($site->fresh(['business', 'template']), true)]);
    }

    /** POST /admin/directory/sites/{site}/suspend { note } */
    public function suspend(Request $request, BusinessSite $site): JsonResponse
    {
        $note = $this->note($request, 'Say why, so the owner knows what to fix.');
        $this->sites->suspend($site, $request->user(), $note);

        return response()->json(['message' => 'Website paused. It is offline until you bring it back.', 'data' => SitePresent::site($site->fresh(['business', 'template']), true)]);
    }

    /** POST /admin/directory/sites/{site}/restore */
    public function restore(Request $request, BusinessSite $site): JsonResponse
    {
        $this->sites->restore($site, $request->user());

        return response()->json(['message' => 'Website brought back.', 'data' => SitePresent::site($site->fresh(['business', 'template']), true)]);
    }

    /** DELETE /admin/directory/sites/{site} */
    public function destroy(BusinessSite $site): JsonResponse
    {
        $site->delete();

        return response()->json(['message' => 'Website deleted. The listing stays.']);
    }

    /** POST /admin/directory/sites/bulk { action: approve|suspend|restore|delete, ids[], note? } */
    public function bulk(Request $request): JsonResponse
    {
        $data = $request->validate([
            'action' => ['required', Rule::in(['approve', 'suspend', 'restore', 'delete'])],
            'ids' => ['required', 'array', 'max:100'],
            'ids.*' => ['string'],
            'note' => ['required_if:action,suspend', 'nullable', 'string', 'max:500'],
        ], ['note.required_if' => 'Say why, so the owners know what to fix.']);

        $done = 0;
        $skipped = 0;
        foreach (BusinessSite::whereIn('ulid', $data['ids'])->with(['business', 'template'])->get() as $site) {
            try {
                match ($data['action']) {
                    'approve' => $this->sites->approve($site, $request->user()),
                    'suspend' => $this->sites->suspend($site, $request->user(), $data['note']),
                    'restore' => $this->sites->restore($site, $request->user()),
                    'delete' => $site->delete(),
                };
                $done++;
            } catch (FriendlyException) {
                $skipped++;
            }
        }
        $verb = ['approve' => 'published', 'suspend' => 'paused', 'restore' => 'brought back', 'delete' => 'deleted'][$data['action']];
        $message = ($done === 1 ? '1 website' : "{$done} websites")." {$verb}.";
        if ($skipped) {
            $message .= ' '.($skipped === 1 ? '1 was' : "{$skipped} were").' skipped because nothing was waiting for that.';
        }

        return response()->json(['message' => $message]);
    }

    private function saveAndMaybePublish(Request $request, Business $business, array $data): BusinessSite
    {
        $site = $this->sites->save($business, $data, $request->user(), staff: true);
        if (array_key_exists('is_custom', $data)) {
            $site->update(['is_custom' => (bool) $data['is_custom']]);
        }
        if (! empty($data['publish'])) {
            $this->sites->approve($site, $request->user(), fromDraft: true);
        }

        return $site->fresh(['business', 'template', 'submitter', 'reviewer']);
    }

    private function validated(Request $request, bool $creating = false): array
    {
        return $request->validate([
            ...($creating ? ['business_slug' => ['required', 'string', Rule::exists('businesses', 'slug')]] : []),
            'template' => ['required', 'string', Rule::exists('site_templates', 'key')],
            'color' => ['nullable', 'string', Rule::in(SiteSections::COLORS)],
            'is_custom' => ['sometimes', 'boolean'],
            'publish' => ['sometimes', 'boolean'],
            ...($request->has('sections') ? SiteSections::rules((array) $request->input('sections', [])) : []),
        ], [
            'business_slug.required' => 'Choose the business.',
            'business_slug.exists' => 'We couldn’t find that business.',
            'template.required' => 'Choose a template.',
            ...SiteSections::messages(),
        ]);
    }

    private function note(Request $request, string $hint): string
    {
        return $request->validate(['note' => ['required', 'string', 'max:500']], ['note.required' => $hint])['note'];
    }
}
