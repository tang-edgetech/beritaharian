<?php

namespace App\Http\Controllers\Api\Partner;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Http\Resources\Partners\PartnerPresent;
use App\Models\Area;
use App\Models\Civic\Incident;
use App\Models\Directory\Business;
use App\Models\Directory\Sector;
use App\Models\News\Article;
use App\Models\News\Category;
use App\Models\Partners\ApiPartner;
use App\Models\Partners\PartnerSubmission;
use App\Models\Partners\PartnerWebhook;
use App\Services\Partners\PartnerNews;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Validator;

/**
 * The partner API, version 1 (/api/v1/partner/…). Every route sits behind PartnerApiAuth: a live key, an
 * allowed IP and the route's scope. Documented in docs/api/partner-api.md and served as OpenAPI at /openapi.json.
 */
class PartnerApiController extends Controller
{
    private const ARTICLE_WITH = ['category', 'area', 'author', 'cover'];

    // ---- who am I ---------------------------------------------------------------------------------

    /** GET /me: the partner, its scopes, the caller's IP and the webhook events it can listen to. */
    public function me(Request $request): JsonResponse
    {
        $partner = $this->partner($request);

        return response()->json(['data' => [
            'partner' => ['id' => $partner->ulid, 'name' => $partner->name, 'slug' => $partner->slug],
            'scopes' => $partner->scopes,
            'key' => ['name' => $request->attributes->get('api_key')->name, 'expires_at' => $request->attributes->get('api_key')->expires_at?->toIso8601String()],
            'your_ip' => $request->ip(),
            'webhook_events' => array_keys(array_filter(PartnerWebhook::EVENTS, fn ($scope) => $partner->can($scope))),
            'limits' => ['requests_per_minute' => 120, 'stories_per_minute' => 20],
        ]]);
    }

    // ---- news -------------------------------------------------------------------------------------

    /** GET /news?lang=&category=&area=&label=&updated_since=&sort=&page=&per_page= */
    public function news(Request $request): JsonResponse
    {
        $lang = $this->lang($request);
        $query = Article::live()->whereNull('api_partner_id')->with(self::ARTICLE_WITH)
            ->when($request->query('category'), fn (Builder $b, $slug) => $b->whereHas('category', fn (Builder $c) => $c->where('slug', $slug)))
            ->when($request->query('area'), fn (Builder $b, $slug) => $b->whereIn('area_id', Area::where('slug', $slug)->first()?->selfAndChildIds() ?? [0]))
            ->when(in_array($request->query('label'), [Article::LABEL_VERIFIED, Article::LABEL_DEVELOPING, Article::LABEL_CORRECTED], true), fn (Builder $b) => $b->where('truth_label', $request->query('label')))
            ->when($this->since($request), fn (Builder $b, Carbon $since) => $b->where('updated_at', '>=', $since));
        // "updated" walks changes oldest first, for keeping a copy in sync
        $request->query('sort') === 'updated' ? $query->orderBy('updated_at')->orderBy('id') : $query->latest('published_at')->orderByDesc('id');

        return $this->page($query->paginate($this->pageSize($request)), fn (Article $a) => PartnerPresent::article($a, $lang));
    }

    /** GET /news/{id or slug} */
    public function newsShow(Request $request, string $article): JsonResponse
    {
        $found = Article::live()->whereNull('api_partner_id')->with([...self::ARTICLE_WITH, 'tags', 'sources', 'corrections'])
            ->where(fn (Builder $b) => $b->where('ulid', $article)->orWhere('slug', $article))->first()
            ?? throw new FriendlyException('No published story with that id or slug.', 'NOT_FOUND', 404);

        return response()->json(['data' => PartnerPresent::article($found, $this->lang($request), true)]);
    }

    /** GET /categories */
    public function categories(Request $request): JsonResponse
    {
        $lang = $this->lang($request);

        return response()->json(['data' => Category::ordered()->where('is_active', true)->get()->map(fn (Category $c) => [
            'slug' => $c->slug,
            'name' => $c->getTranslation('name', $lang),
        ])->values()]);
    }

    /** GET /areas: districts with their localities. */
    public function areas(Request $request): JsonResponse
    {
        $lang = $this->lang($request);
        $shape = fn (Area $a) => ['slug' => $a->slug, 'name' => $a->getTranslation('name', $lang), 'latitude' => $a->latitude, 'longitude' => $a->longitude];

        return response()->json(['data' => Area::whereNull('parent_id')->with('children')->orderBy('position')->get()
            ->map(fn (Area $d) => $shape($d) + ['children' => $d->children->map($shape)->values()->all()])->values()]);
    }

    // ---- alerts -----------------------------------------------------------------------------------

    /** GET /alerts?state=active|resolved|all&type=&area=&severity=&updated_since=&page= */
    public function alerts(Request $request): JsonResponse
    {
        $this->lang($request);
        $query = Incident::alerts()->with(['type', 'area', 'publicPhotos'])
            ->when($request->query('state') ?: 'active', fn (Builder $q, $state) => match ($state) {
                'resolved' => $q->where('status', Incident::CLOSED),
                'all' => $q,
                default => $q->where('status', Incident::VERIFIED),
            })
            ->when($request->query('type'), fn (Builder $q, $slug) => $q->whereHas('type', fn (Builder $t) => $t->whereIn('slug', (array) $slug)))
            ->when($request->query('severity'), fn (Builder $q, $s) => $q->whereIn('severity', (array) $s))
            ->when($request->query('area'), fn (Builder $q, $slug) => $q->whereIn('area_id', Area::where('slug', $slug)->first()?->selfAndChildIds() ?? [0]))
            ->when($this->since($request), fn (Builder $q, Carbon $since) => $q->where('updated_at', '>=', $since));
        $request->query('sort') === 'updated' ? $query->orderBy('updated_at')->orderBy('id') : $query->orderByDesc('alert_published_at')->orderByDesc('id');

        return $this->page($query->paginate($this->pageSize($request)), fn (Incident $i) => PartnerPresent::alert($i));
    }

    /** GET /alerts/{ref} */
    public function alertShow(Request $request, string $ref): JsonResponse
    {
        $this->lang($request);
        $incident = Incident::alerts()->with(['type', 'area', 'publicPhotos'])->where('reference_no', $ref)->first()
            ?? throw new FriendlyException('No public alert with that reference.', 'NOT_FOUND', 404);

        return response()->json(['data' => PartnerPresent::alert($incident, true)]);
    }

    // ---- places -----------------------------------------------------------------------------------

    /** GET /places?category=&area=&q=&updated_since=&page= */
    public function places(Request $request): JsonResponse
    {
        $this->lang($request);
        $query = Business::active()->with(['sector.parent', 'logo', 'locations.area'])
            ->when($request->query('category'), fn (Builder $b, $slug) => $b->whereIn('sector_id', Sector::where('slug', $slug)->first()?->selfAndChildIds() ?? [0]))
            ->when($request->query('area'), function (Builder $b, $slug) {
                $ids = Area::where('slug', $slug)->first()?->selfAndChildIds() ?? [0];
                $b->whereHas('locations', fn (Builder $l) => $l->whereIn('area_id', $ids));
            })
            ->when(trim((string) $request->query('q')), fn (Builder $b, $term) => $b->where('search_text', 'like', "%{$term}%"))
            ->when($this->since($request), fn (Builder $b, Carbon $since) => $b->where('updated_at', '>=', $since));
        $request->query('sort') === 'updated' ? $query->orderBy('updated_at')->orderBy('id') : $query->orderBy('slug');

        return $this->page($query->paginate($this->pageSize($request)), fn (Business $b) => PartnerPresent::place($b));
    }

    /** GET /places/{id or slug} */
    public function placeShow(Request $request, string $place): JsonResponse
    {
        $this->lang($request);
        $business = Business::active()->with(['sector.parent', 'logo', 'photos', 'locations.area', 'locations.hours', 'site'])
            ->where(fn (Builder $b) => $b->where('ulid', $place)->orWhere('slug', $place))->first()
            ?? throw new FriendlyException('No place with that id or slug.', 'NOT_FOUND', 404);

        return response()->json(['data' => PartnerPresent::place($business, true)]);
    }

    // ---- stories partners send us ------------------------------------------------------------------

    /** POST /submissions: one story. Sending the same external_id again updates it while it is still in review. */
    public function submit(Request $request, PartnerNews $news): JsonResponse
    {
        $data = Validator::make($request->all(), PartnerNews::rules(), [
            'canonical_url.required' => 'canonical_url is required: the address of the story on your own site, so we can credit and link to it.',
        ])->validate();
        [$submission, $isNew, $changed] = $news->receive($this->partner($request), $data, 'api');
        $state = $submission->state();
        $message = match (true) {
            $submission->status === PartnerSubmission::FAILED => 'Received, but the story could not be used: '.$submission->error,
            ! $changed => 'Received. This is the same as the version we already have, so nothing changed.',
            $submission->error !== null => 'Received, but this version could not be used: '.$submission->error.' The earlier version is still with the newsroom.',
            $state === 'in_review' => $isNew ? 'Received. The story is waiting for an editor.' : 'Updated. The newsroom sees your latest version.',
            default => 'Received. The newsroom has already decided on this story, so this version was kept for reference only.',
        };

        return response()->json(['message' => $message, 'data' => PartnerPresent::submission($submission)], $isNew ? 201 : 200);
    }

    /** GET /submissions?state=&page= */
    public function submissions(Request $request): JsonResponse
    {
        $query = PartnerSubmission::where('api_partner_id', $this->partner($request)->id)->with('article.category')->latest('updated_at')->orderByDesc('id');

        return $this->page($query->paginate($this->pageSize($request)), fn (PartnerSubmission $s) => PartnerPresent::submission($s));
    }

    /** GET /submissions/{id or external_id} */
    public function submissionShow(Request $request, string $submission): JsonResponse
    {
        $found = PartnerSubmission::where('api_partner_id', $this->partner($request)->id)->with('article.category')
            ->where(fn (Builder $b) => $b->where('ulid', $submission)->orWhere('external_id', $submission))->first()
            ?? throw new FriendlyException('No story of yours with that id.', 'NOT_FOUND', 404);

        return response()->json(['data' => PartnerPresent::submission($found)]);
    }

    // ---- the description of this API --------------------------------------------------------------

    /** GET /openapi.json (no key needed) */
    public function openapi(): JsonResponse
    {
        $spec = json_decode((string) file_get_contents(resource_path('api/partner-v1.openapi.json')), true);
        $spec['servers'] = [['url' => rtrim((string) config('app.url'), '/').'/api/v1/partner']];

        return response()->json($spec);
    }

    // ---- helpers ----------------------------------------------------------------------------------

    private function partner(Request $request): ApiPartner
    {
        return $request->attributes->get('partner');
    }

    /** ?lang=en|ms|zh (default en): the language of names and, where translated, of stories. */
    private function lang(Request $request): string
    {
        $lang = in_array($request->query('lang'), PartnerNews::LANGUAGES, true) ? $request->query('lang') : 'en';
        app()->setLocale($lang);

        return $lang;
    }

    private function since(Request $request): ?Carbon
    {
        $value = $request->query('updated_since');
        if (! $value) {
            return null;
        }
        try {
            return Carbon::parse((string) $value)->setTimezone(config('app.timezone'));
        } catch (\Throwable) {
            throw new FriendlyException('updated_since must be a date and time, e.g. 2026-12-14T08:00:00+08:00.', 'VALIDATION_FAILED');
        }
    }

    private function pageSize(Request $request): int
    {
        return min(50, max(1, (int) $request->query('per_page', 20)));
    }

    private function page(LengthAwarePaginator $page, callable $shape): JsonResponse
    {
        return response()->json([
            'data' => collect($page->items())->map($shape)->values(),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'per_page' => $page->perPage(), 'total' => $page->total()],
        ]);
    }
}
