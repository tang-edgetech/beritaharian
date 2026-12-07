<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Http\Resources\Billing\SalesPresent;
use App\Http\Resources\Directory\Present;
use App\Http\Resources\Site\SitePresent;
use App\Models\Directory\Business;
use App\Models\Media;
use App\Models\Site\Banner;
use App\Models\Site\BusinessSite;
use App\Models\Site\SiteLayoutRequest;
use App\Models\Site\SiteTemplate;
use App\Services\SettingService;
use App\Services\Sites\LayoutRequests;
use App\Services\Sites\SiteService;
use App\Support\Money;
use App\Support\SiteSections;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** A business owner's website: pick a template, fill in sections, send it for review (public site, My Business > Website). */
class BusinessSiteController extends Controller
{
    public function __construct(private SiteService $sites) {}

    /** GET /me/businesses/{business}/site */
    public function show(Request $request, Business $business, SettingService $settings): JsonResponse
    {
        $this->ensureManager($request, $business);
        $plan = $business->currentPlan();
        $site = $business->site?->load('template');

        return response()->json(['data' => [
            'site' => $site ? SitePresent::site($site->setRelation('business', $business)) : null,
            'problems' => $site ? $this->sites->problems($site->setRelation('business', $business)) : [],
            'templates' => SiteTemplate::where('is_active', true)->ordered()->with('preview')->get()
                ->map(fn (SiteTemplate $t) => SitePresent::template($t, $this->sites->templateAllowed($t, $plan))),
            'plan' => $plan ? SalesPresent::plan($plan) : null,
            'limits' => $this->sites->limits($plan),
            'photos' => $business->photos->concat($business->logo ? [$business->logo] : [])->map(fn (Media $m) => $m->toPublic())->values(),
            'schema' => SitePresent::schema(),
            'custom_layout_from' => Money::format(Money::toSen($settings->get('billing', 'site_custom_layout_price', 300))),
            'layout_request' => ($latest = SiteLayoutRequest::where('business_id', $business->id)->latest('id')->with('invoice')->first())
                ? LayoutRequests::present($latest) : null,
        ]]);
    }

    /** PUT /me/businesses/{business}/site { template, color?, sections? } — saves the draft; nothing goes public until approved. */
    public function update(Request $request, Business $business): JsonResponse
    {
        $this->ensureManager($request, $business);
        $site = $this->sites->save($business, $this->validated($request), $request->user());

        return response()->json([
            'message' => __('Saved. Send it for review when it’s ready.'),
            'data' => SitePresent::site($site),
            'problems' => $this->sites->problems($site),
        ]);
    }

    /**
     * GET /me/businesses/{business}/site/preview — the saved draft drawn the way readers will see it,
     * in the language asked for (X-Locale), so the owner can check it before sending it for review.
     */
    public function preview(Request $request, Business $business): JsonResponse
    {
        $this->ensureManager($request, $business);
        $site = $business->site;
        if (! $site) {
            throw new FriendlyException(__('Choose a template and save your website first.'), 'NO_SITE', 404);
        }
        $business->load(['sector.parent', 'logo', 'photos', 'locations.area', 'locations.hours', 'communityPhotos']);
        $locale = app()->getLocale();

        return response()->json(['data' => [
            ...$this->sites->presentPublic($site->setRelation('business', $business), $locale, true),
            'id' => $site->ulid,
            'place' => Present::detail($business),
            'promotions' => Banner::live()->ordered()->with('image')->where('business_id', $business->id)->whereNotNull('image_id')->limit(6)->get()
                ->map(fn (Banner $b) => $b->toPublic($locale))->values(),
        ]]);
    }

    /** POST /me/businesses/{business}/site/layout-request { message } — asks for a quote for a custom layout. */
    public function requestLayout(Request $request, Business $business, LayoutRequests $layouts): JsonResponse
    {
        $this->ensureManager($request, $business);
        $message = $request->validate(
            ['message' => ['required', 'string', 'min:20', 'max:2000']],
            ['message.required' => __('Tell us what you have in mind.'), 'message.min' => __('Please add a little more detail, so we can price it.')],
        )['message'];
        $layoutRequest = $layouts->ask($business, $request->user(), $message);

        return response()->json([
            'message' => __('Thanks! We’ll reply with a quote, usually within two working days.'),
            'data' => LayoutRequests::present($layoutRequest->load('invoice')),
        ], 201);
    }

    /** POST /me/businesses/{business}/site/submit */
    public function submit(Request $request, Business $business): JsonResponse
    {
        $site = $this->ownSite($request, $business);
        $this->sites->submit($site, $request->user());

        return response()->json([
            'message' => __('Sent for review. We usually check websites within one working day.'),
            'data' => SitePresent::site($site),
        ]);
    }

    /** POST /me/businesses/{business}/site/withdraw */
    public function withdraw(Request $request, Business $business): JsonResponse
    {
        $site = $this->ownSite($request, $business);
        $this->sites->withdraw($site);

        return response()->json(['message' => __('Taken back from review. You can keep editing.'), 'data' => SitePresent::site($site)]);
    }

    private function validated(Request $request): array
    {
        return $request->validate([
            'template' => ['required', 'string', 'max:40'],
            'color' => ['nullable', 'string', Rule::in(SiteSections::COLORS)],
            ...($request->has('sections') ? SiteSections::rules((array) $request->input('sections', [])) : []),
        ], [
            'template.required' => 'Please choose a template.',
            ...SiteSections::messages(),
        ]);
    }

    private function ownSite(Request $request, Business $business): BusinessSite
    {
        $this->ensureManager($request, $business);
        $site = $business->site ?? throw new FriendlyException('Start your website first: choose a template.', 'NO_SITE', 404);

        return $site->setRelation('business', $business)->load('template');
    }

    private function ensureManager(Request $request, Business $business): void
    {
        if (! $business->isManagedBy($request->user())) {
            throw new FriendlyException('Only the people who manage this place can open this page.', 'NOT_MANAGER', 403);
        }
    }
}
