<?php

namespace App\Http\Controllers\Api\Admin\Directory;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Http\Resources\Directory\Present;
use App\Models\Area;
use App\Models\Directory\Business;
use App\Models\Directory\BusinessClaim;
use App\Models\Directory\PhotoSubmission;
use App\Models\Directory\Review;
use App\Models\Directory\Sector;
use App\Models\Site\BusinessSite;
use App\Models\Site\SiteLayoutRequest;
use App\Models\User;
use App\Services\Directory\BusinessService;
use App\Services\Directory\Geocoder;
use App\Support\Translations;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\AllowedSort;
use Spatie\QueryBuilder\QueryBuilder;

class BusinessController extends Controller
{
    private const WITH = ['sector.parent', 'logo', 'locations.area', 'creator'];

    private const WITH_FULL = ['sector.parent', 'logo', 'photos', 'locations.area', 'locations.hours', 'members', 'creator'];

    public function __construct(private BusinessService $businesses) {}

    /** GET /admin/directory/businesses?filter[q]=&filter[status]=&filter[sector]=&filter[area]=&filter[claimed]=yes&filter[trashed]=only&sort=-updated_at */
    public function index(Request $request): JsonResponse
    {
        $page = QueryBuilder::for(Business::query()->with(self::WITH))
            ->allowedFilters(
                AllowedFilter::callback('q', fn (Builder $q, $value) => $q->where(fn (Builder $w) => $w
                    ->where('search_text', 'like', "%{$value}%")->orWhere('slug', 'like', '%'.str($value)->slug().'%')->orWhere('ssm_number', 'like', "%{$value}%"))),
                AllowedFilter::callback('status', fn (Builder $q, $value) => $q->whereIn('status', (array) $value)),
                // a main category includes its sub-categories
                AllowedFilter::callback('sector', fn (Builder $q, $value) => $q->whereIn('sector_id', Sector::where('slug', $value)->first()?->selfAndChildIds() ?? [0])),
                AllowedFilter::callback('area', function (Builder $q, $value) {
                    $area = Area::where('slug', $value)->first();
                    $q->whereHas('locations', fn (Builder $l) => $l->whereIn('area_id', $area ? $area->selfAndChildIds() : [0]));
                }),
                AllowedFilter::callback('claimed', fn (Builder $q, $value) => $q->where('is_claimed', $value === 'yes')),
                // own-website link: waiting (an owner's link to check) | checked | none
                AllowedFilter::callback('website', fn (Builder $q, $value) => match ($value) {
                    'waiting' => $q->whereNotNull('contacts->website')->whereNull('website_checked_at'),
                    'checked' => $q->whereNotNull('contacts->website')->whereNotNull('website_checked_at'),
                    default => $q->whereNull('contacts->website'),
                }),
                AllowedFilter::trashed(),
            )
            ->allowedSorts('created_at', 'updated_at', AllowedSort::field('name', 'slug'), AllowedSort::field('rating', 'rating_avg'), AllowedSort::field('reviews', 'rating_count'))
            ->defaultSort('-updated_at')
            ->paginate($this->perPage($request))
            ->withQueryString();

        return response()->json([
            'data' => collect($page->items())->map(fn (Business $b) => Present::business($b)),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'per_page' => $page->perPage(), 'total' => $page->total(), 'from' => $page->firstItem(), 'to' => $page->lastItem()],
        ]);
    }

    /** Counts for menu badges and the directory home. */
    public function summary(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json(['data' => [
            'places' => Business::active()->count(),
            'new_places' => $user->can('directory.claims') ? Business::where('status', Business::PENDING)->count() : 0,
            'claims' => $user->can('directory.claims') ? BusinessClaim::where('status', BusinessClaim::PENDING)->count() : 0,
            'reviews_to_check' => $user->can('reviews.moderate') ? Review::whereIn('status', [Review::PENDING, Review::HELD])->count() : 0,
            'reported_reviews' => $user->can('reviews.moderate') ? Review::where('status', Review::VISIBLE)->where('open_reports', '>', 0)->count() : 0,
            'photos_to_check' => $user->can('directory.photos') ? PhotoSubmission::where('status', PhotoSubmission::PENDING)->count() : 0,
            'website_links_to_check' => $user->can('directory.manage') ? Business::whereNotNull('contacts->website')->whereNull('website_checked_at')->count() : 0,
            'websites_to_review' => $user->can('sites.manage') ? BusinessSite::where('review', BusinessSite::REVIEW_PENDING)->count() : 0,
            // new requests need a quote; paid ones need building
            'layout_requests' => $user->can('sites.manage') ? SiteLayoutRequest::whereIn('status', [SiteLayoutRequest::NEW, SiteLayoutRequest::PAID])->count() : 0,
        ]]);
    }

    public function show(Business $business): JsonResponse
    {
        return response()->json(['data' => $this->present($business->load(self::WITH_FULL))]);
    }

    public function store(Request $request): JsonResponse
    {
        $business = $this->businesses->save(null, $this->validated($request), $request->user());

        return response()->json(['message' => 'Place added.', 'data' => $this->present($business->fresh()->load(self::WITH_FULL))], 201);
    }

    public function update(Request $request, Business $business): JsonResponse
    {
        $business = $this->businesses->save($business, $this->validated($request, $business), $request->user());

        return response()->json(['message' => 'Place saved.', 'data' => $this->present($business->fresh()->load(self::WITH_FULL))]);
    }

    public function destroy(Business $business): JsonResponse
    {
        $business->delete();

        return response()->json(['message' => 'Place deleted. You can restore it from the deleted list.']);
    }

    public function restore(Business $business): JsonResponse
    {
        $business->restore();

        return response()->json(['message' => 'Place restored.']);
    }

    /** POST /admin/directory/businesses/{id}/status { action: approve|suspend|reinstate, note? } */
    public function status(Request $request, Business $business): JsonResponse
    {
        $data = $request->validate([
            'action' => ['required', Rule::in(['approve', 'suspend', 'reinstate'])],
            'note' => [Rule::requiredIf($request->input('action') === 'suspend'), 'nullable', 'string', 'max:1000'],
        ], ['note.required' => 'Please write why, so the owner can be told.']);

        $message = match ($data['action']) {
            'approve' => $this->authorizeClaims($request) ?? tap('Approved. The place is on the map.', fn () => $this->businesses->approve($business, $request->user())),
            'suspend' => tap('Taken off the map.', fn () => $this->businesses->suspend($business, $data['note'])),
            'reinstate' => tap('Back on the map.', fn () => $this->businesses->reinstate($business)),
        };

        return response()->json(['message' => $message, 'data' => $this->present($business->fresh()->load(self::WITH_FULL))]);
    }

    /** POST /admin/directory/businesses/{id}/website { action: approve|remove } — the owner's own-website link. */
    public function website(Request $request, Business $business): JsonResponse
    {
        $data = $request->validate(['action' => ['required', Rule::in(['approve', 'remove'])]]);
        $this->businesses->checkWebsite($business, $data['action'], $request->user());

        return response()->json([
            'message' => $data['action'] === 'approve' ? 'Website link approved. It shows on the place page now.' : 'Website link removed.',
            'data' => $this->present($business->fresh()->load(self::WITH_FULL)),
        ]);
    }

    /** POST /admin/directory/businesses/bulk { action: approve|suspend|delete|website_approve, ids[], note? } */
    public function bulk(Request $request): JsonResponse
    {
        $data = $request->validate([
            'action' => ['required', Rule::in(['approve', 'suspend', 'delete', 'website_approve'])],
            'ids' => ['required', 'array', 'max:100'],
            'ids.*' => ['string'],
            'note' => [Rule::requiredIf($request->input('action') === 'suspend'), 'nullable', 'string', 'max:1000'],
        ]);
        if ($data['action'] === 'approve') {
            $this->authorizeClaims($request);
        }
        $count = 0;
        DB::transaction(function () use ($data, $request, &$count) {
            foreach (Business::whereIn('ulid', $data['ids'])->get() as $business) {
                if ($data['action'] === 'website_approve') {
                    // only links that are waiting; places without one are skipped
                    if ($business->websiteStatus() === 'waiting') {
                        $this->businesses->checkWebsite($business, 'approve', $request->user());
                        $count++;
                    }

                    continue;
                }
                match ($data['action']) {
                    'approve' => $business->status === Business::PENDING && $this->businesses->approve($business, $request->user()),
                    'suspend' => $this->businesses->suspend($business, $data['note']),
                    'delete' => $business->delete(),
                };
                $count++;
            }
        });

        if ($data['action'] === 'website_approve') {
            return response()->json(['message' => $count === 1 ? 'Website link approved for 1 place.' : "Website links approved for {$count} places."]);
        }
        $done = ['approve' => 'approved', 'suspend' => 'taken off the map', 'delete' => 'deleted'][$data['action']];

        return response()->json(['message' => $count === 1 ? "1 place {$done}." : "{$count} places {$done}."]);
    }

    public function addPhoto(Request $request, Business $business): JsonResponse
    {
        $data = $request->validate(['photo' => ['required', 'image', 'max:8192'], 'collection' => ['required', Rule::in(['gallery', 'logo'])], 'alt' => ['nullable', 'string', 'max:200']]);
        $media = $this->businesses->addPhoto($business, $request->file('photo'), $data['collection'], $request->user(), $data['alt'] ?? null);

        return response()->json(['message' => $data['collection'] === 'logo' ? 'Logo updated.' : 'Photo added.', 'data' => $media->toPublic()], 201);
    }

    public function removePhoto(Business $business, string $media): JsonResponse
    {
        $this->businesses->removePhoto($business, $media);

        return response()->json(['message' => 'Photo removed.']);
    }

    public function reorderPhotos(Request $request, Business $business): JsonResponse
    {
        $this->businesses->reorderPhotos($business, $request->validate(['ids' => ['required', 'array'], 'ids.*' => ['string']])['ids']);

        return response()->json(['message' => 'New order saved.']);
    }

    /** DELETE /admin/directory/businesses/{id}/members/{user} */
    public function removeMember(Business $business, User $user): JsonResponse
    {
        $business->members()->detach($user->id);
        if (! $business->members()->exists()) {
            $business->forceFill(['is_claimed' => false])->save();
        }

        return response()->json(['message' => "{$user->name} no longer manages this place."]);
    }

    /** GET /admin/directory/geocode?q= */
    public function geocode(Request $request, Geocoder $geocoder): JsonResponse
    {
        return response()->json(['data' => $geocoder->search((string) $request->query('q'))]);
    }

    /** Districts and localities with their centre, for pickers and the map. */
    public function areas(): JsonResponse
    {
        $districts = Area::whereNull('parent_id')->with('children')->orderBy('position')->get();
        $shape = fn (Area $a) => ['slug' => $a->slug, 'name' => $a->getTranslation('name', 'en'), 'latitude' => $a->latitude, 'longitude' => $a->longitude];

        return response()->json(['data' => $districts->map(fn (Area $d) => $shape($d) + ['children' => $d->children->map($shape)->all()])]);
    }

    private function authorizeClaims(Request $request): ?string
    {
        if (! $request->user()->can('directory.claims')) {
            throw new FriendlyException('Approving new places needs the “Approve new places and ownership claims” permission.', 'FORBIDDEN', 403);
        }

        return null;
    }

    /** The editable listing plus the staff-written Bahasa Melayu and Chinese descriptions. */
    private function present(Business $business): array
    {
        return Present::business($business, true) + ['translations' => Translations::present($business, ['description'])];
    }

    private function validated(Request $request, ?Business $business = null): array
    {
        return $request->validate([
            'sector' => ['required', 'string', 'exists:sectors,slug'],
            'name' => ['required', 'string', 'max:120'],
            'slug' => ['nullable', 'string', 'max:120', 'alpha_dash'],
            'description' => ['nullable', 'string', 'max:3000'],
            'ssm_number' => ['nullable', 'string', 'max:40'],
            'status' => [$business ? 'prohibited' : 'nullable', Rule::in(Business::STATUSES)],
            'details' => ['nullable', 'array'],
            'contacts' => ['nullable', 'array'],
            'contacts.*' => ['nullable', 'string', 'max:190'],
            'contacts.email' => ['nullable', 'email', 'max:190'],
            'locations' => ['required', 'array', 'min:1', 'max:50'],
            'locations.*.id' => ['nullable', 'string'],
            'locations.*.label' => ['nullable', 'string', 'max:120'],
            'locations.*.address' => ['required', 'string', 'max:300'],
            'locations.*.postcode' => ['nullable', 'string', 'max:10'],
            'locations.*.area' => ['nullable', 'string', 'exists:areas,slug'],
            'locations.*.latitude' => ['required', 'numeric', 'between:-90,90'],
            'locations.*.longitude' => ['required', 'numeric', 'between:-180,180'],
            'locations.*.phone' => ['nullable', 'string', 'max:30'],
            'locations.*.hours_note' => ['nullable', 'string', 'max:200'],
            'locations.*.is_primary' => ['boolean'],
            'locations.*.hours' => ['nullable', 'array'],
            ...Translations::rules(['description' => 3000]),
        ], [
            'name.required' => 'Please give the place a name.',
            'sector.required' => 'Please choose a category.',
            'locations.required' => 'Please add at least one address.',
            'locations.*.address.required' => 'Please fill in the address.',
            'locations.*.latitude.required' => 'Please put the pin on the map.',
        ]);
    }
}
