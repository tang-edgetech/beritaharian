<?php

namespace App\Http\Controllers\Api\Admin\Billing;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Http\Resources\Billing\SalesPresent;
use App\Models\Billing\AdSlot;
use App\Models\Billing\PaymentCheckout;
use App\Models\Billing\Placement;
use App\Models\Billing\Plan;
use App\Models\Billing\Subscription;
use App\Support\Money;
use App\Support\Translations;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/** What businesses can buy: listing plans and promotion slots. Prices change only new orders. */
class PlanController extends Controller
{
    // ---- plans ----------------------------------------------------------------

    public function plans(): JsonResponse
    {
        return response()->json([
            'data' => Plan::withCount(['subscriptions as live_count' => fn ($q) => $q->live()])->ordered()->get()->map(fn ($p) => $this->presentPlan($p)),
            'features' => SalesPresent::featureList(),
        ]);
    }

    public function showPlan(Plan $plan): JsonResponse
    {
        return response()->json(['data' => $this->presentPlan($plan->loadCount(['subscriptions as live_count' => fn ($q) => $q->live()])), 'features' => SalesPresent::featureList()]);
    }

    public function storePlan(Request $request): JsonResponse
    {
        $data = $this->planInput($request);
        $plan = DB::transaction(function () use ($data) {
            $plan = Plan::create([...$this->planFields($data), 'slug' => $this->uniqueSlug(Plan::class, $data['slug'] ?? $data['name']), 'position' => (int) Plan::max('position') + 1]);
            $this->translate($plan, $data);
            $this->onlyOneDefault($plan);

            return $plan;
        });

        return response()->json(['message' => 'Plan added.', 'data' => $this->presentPlan($plan)], 201);
    }

    public function updatePlan(Request $request, Plan $plan): JsonResponse
    {
        $data = $this->planInput($request, $plan);
        DB::transaction(function () use ($plan, $data) {
            // translations go in the same save, so wasChanged('price_sen') below still tells the truth
            $plan->fill($this->planFields($data));
            Translations::apply($plan, $data, ['name', 'description']);
            $plan->save();
            $this->onlyOneDefault($plan);
        });
        $live = $plan->subscriptions()->live()->count();

        return response()->json([
            'message' => $live && $plan->wasChanged('price_sen')
                ? "Plan saved. The new price applies to new orders and to the next renewal of the {$live} listing(s) on this plan."
                : 'Plan saved.',
            'data' => $this->presentPlan($plan),
        ]);
    }

    public function destroyPlan(Plan $plan): JsonResponse
    {
        if ($plan->subscriptions()->exists()) {
            throw new FriendlyException('Listings have ordered this plan, so it can’t be deleted. Turn it off instead to stop new orders.', 'PLAN_IN_USE');
        }
        if ($plan->is_default) {
            throw new FriendlyException('This is the free plan every listing starts on. Make another plan the starting plan first.', 'PLAN_DEFAULT');
        }
        $plan->delete();

        return response()->json(['message' => 'Plan deleted.']);
    }

    public function reorderPlans(Request $request): JsonResponse
    {
        $data = $request->validate(['slugs' => ['required', 'array'], 'slugs.*' => ['string']]);
        foreach ($data['slugs'] as $position => $slug) {
            Plan::where('slug', $slug)->update(['position' => $position]);
        }

        return response()->json(['message' => 'Order saved.']);
    }

    // ---- promotion slots ------------------------------------------------------

    public function slots(): JsonResponse
    {
        return response()->json(['data' => AdSlot::withCount(['placements as live_count' => fn ($q) => $q->liveOn(today())])->ordered()->get()->map(fn ($s) => $this->presentSlot($s))]);
    }

    public function showSlot(AdSlot $slot): JsonResponse
    {
        return response()->json(['data' => $this->presentSlot($slot->loadCount(['placements as live_count' => fn ($q) => $q->liveOn(today())]))]);
    }

    public function storeSlot(Request $request): JsonResponse
    {
        $data = $this->slotInput($request);
        $slot = AdSlot::create([...$this->slotFields($data), 'slug' => $this->uniqueSlug(AdSlot::class, $data['slug'] ?? $data['name'], '_'), 'position' => (int) AdSlot::max('position') + 1]);
        $this->translate($slot, $data);

        return response()->json(['message' => 'Promotion slot added.', 'data' => $this->presentSlot($slot)], 201);
    }

    public function updateSlot(Request $request, AdSlot $slot): JsonResponse
    {
        $data = $this->slotInput($request, $slot);
        $slot->fill($this->slotFields($data));
        Translations::apply($slot, $data, ['name', 'description']);
        $slot->save();

        return response()->json(['message' => 'Promotion slot saved. The new price applies to new bookings.', 'data' => $this->presentSlot($slot)]);
    }

    public function destroySlot(AdSlot $slot): JsonResponse
    {
        if ($slot->placements()->exists()) {
            throw new FriendlyException('This slot has bookings, so it can’t be deleted. Turn it off instead to stop new bookings.', 'SLOT_IN_USE');
        }
        $slot->delete();

        return response()->json(['message' => 'Promotion slot deleted.']);
    }

    public function reorderSlots(Request $request): JsonResponse
    {
        $data = $request->validate(['slugs' => ['required', 'array'], 'slugs.*' => ['string']]);
        foreach ($data['slugs'] as $position => $slug) {
            AdSlot::where('slug', $slug)->update(['position' => $position]);
        }

        return response()->json(['message' => 'Order saved.']);
    }

    /** GET /admin/billing/sales-summary: counts for the sidebar. */
    public function summary(): JsonResponse
    {
        return response()->json(['data' => [
            'bookings_to_check' => Placement::where('status', Placement::REVIEW)->count(),
            'bookings_live' => Placement::liveOn(today())->count(),
            'subscriptions_live' => Subscription::live()->count(),
            'subscriptions_past_due' => Subscription::where('status', Subscription::PAST_DUE)->count(),
            'online_to_review' => PaymentCheckout::where('status', PaymentCheckout::REVIEW)->count(),
            'monthly_value' => Money::format((int) Subscription::live()->get()->sum(fn ($s) => $s->interval === 'year' ? intdiv($s->price_sen, 12) : $s->price_sen)),
        ]]);
    }

    // ---- helpers --------------------------------------------------------------

    private function planInput(Request $request, ?Plan $plan = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:60'],
            'description' => ['nullable', 'string', 'max:300'],
            'slug' => ['nullable', 'string', 'max:40', 'alpha_dash', Rule::unique('plans', 'slug')->ignore($plan?->id)],
            'price' => ['required', 'numeric', 'min:0', 'max:100000'],
            'interval' => ['required', Rule::in(Plan::INTERVALS)],
            'features' => ['nullable', 'array'],
            'features.max_photos' => ['nullable', 'integer', 'min:1', 'max:100'],
            'features.badge' => ['nullable', 'boolean'],
            'features.stats' => ['nullable', 'boolean'],
            'features.slot_discount_percent' => ['nullable', 'integer', 'min:0', 'max:100'],
            'features.website' => ['nullable', 'boolean'],
            'features.site_all_templates' => ['nullable', 'boolean'],
            'features.site_sections' => ['nullable', 'integer', 'min:0', 'max:30'],
            'features.site_pages' => ['nullable', 'integer', 'min:1', 'max:5'],
            'features.featured_tier' => ['nullable', 'integer', 'min:0', 'max:3'],
            'is_active' => ['sometimes', 'boolean'],
            'is_default' => ['sometimes', 'boolean'],
            ...Translations::rules(['name' => 60, 'description' => 300]),
        ]);
    }

    private function planFields(array $data): array
    {
        $price = Money::toSen($data['price']);
        if (! empty($data['is_default']) && $price > 0) {
            throw new FriendlyException('The starting plan must be free.', 'DEFAULT_NOT_FREE');
        }

        return [
            'name' => ['en' => $data['name']],
            'description' => ['en' => $data['description'] ?? ''],
            'price_sen' => $price,
            'interval' => $data['interval'],
            'features' => collect(Plan::FEATURES)->mapWithKeys(fn ($f, $key) => [$key => match ($f['type']) {
                'boolean' => (bool) ($data['features'][$key] ?? $f['default']),
                default => (int) ($data['features'][$key] ?? $f['default']),
            }])->all(),
            'is_active' => (bool) ($data['is_active'] ?? true),
            'is_default' => (bool) ($data['is_default'] ?? false),
        ];
    }

    private function onlyOneDefault(Plan $plan): void
    {
        if ($plan->is_default) {
            Plan::whereKeyNot($plan->id)->update(['is_default' => false]);
        }
    }

    private function slotInput(Request $request, ?AdSlot $slot = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:60'],
            'description' => ['nullable', 'string', 'max:300'],
            'slug' => ['nullable', 'string', 'max:40', 'regex:/^[a-z0-9_]+$/', Rule::unique('ad_slots', 'slug')->ignore($slot?->id)],
            'kind' => ['required', Rule::in(AdSlot::KINDS)],
            'scope' => ['required', Rule::in(AdSlot::SCOPES)],
            'price_per_day' => ['required', 'numeric', 'min:0.01', 'max:100000'],
            'capacity' => ['required', 'integer', 'min:1', 'max:50'],
            'min_days' => ['required', 'integer', 'min:1', 'max:365'],
            'max_days' => ['required', 'integer', 'gte:min_days', 'max:365'],
            'is_active' => ['sometimes', 'boolean'],
            ...Translations::rules(['name' => 60, 'description' => 300]),
        ], ['max_days.gte' => 'The longest booking can’t be shorter than the shortest.']);
    }

    private function slotFields(array $data): array
    {
        return [
            'name' => ['en' => $data['name']],
            'description' => ['en' => $data['description'] ?? ''],
            'kind' => $data['kind'],
            'scope' => $data['scope'],
            'price_per_day_sen' => Money::toSen($data['price_per_day']),
            'capacity' => $data['capacity'],
            'min_days' => $data['min_days'],
            'max_days' => $data['max_days'],
            'is_active' => (bool) ($data['is_active'] ?? true),
        ];
    }

    /** Bahasa Melayu and Chinese name and description; blank keeps the English. */
    private function translate(Plan|AdSlot $item, array $data): void
    {
        Translations::apply($item, $data, ['name', 'description']);
        if ($item->isDirty()) {
            $item->save();
        }
    }

    private function presentPlan(Plan $plan): array
    {
        return SalesPresent::plan($plan, true) + ['translations' => Translations::present($plan, ['name', 'description'])];
    }

    private function presentSlot(AdSlot $slot): array
    {
        return SalesPresent::slot($slot, true) + ['translations' => Translations::present($slot, ['name', 'description'])];
    }

    private function uniqueSlug(string $model, string $value, string $separator = '-'): string
    {
        $base = Str::slug($value, $separator) ?: 'item';
        $slug = $base;
        $i = 2;
        while ($model::where('slug', $slug)->exists()) {
            $slug = $base.$separator.$i++;
        }

        return $slug;
    }
}
