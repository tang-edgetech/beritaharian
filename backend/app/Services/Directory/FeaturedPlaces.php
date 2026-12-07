<?php

namespace App\Services\Directory;

use App\Http\Resources\Directory\Present;
use App\Models\Billing\Subscription;
use App\Models\Directory\Business;
use App\Models\Directory\Sector;
use Illuminate\Database\Eloquent\Builder;

/**
 * The labelled "Featured" strip on /business and each category page: businesses whose live plan has
 * featured_tier above 0. Higher tiers come first; within a tier the order is shuffled every hour so
 * everyone on the same tier gets a fair turn at the front. Normal lists and search are not touched.
 */
class FeaturedPlaces
{
    public const LIMIT = 8;

    /** @return array<int, array> */
    public function list(?Sector $sector = null, int $limit = self::LIMIT): array
    {
        $businesses = Business::active()
            ->whereHas('subscriptions', fn (Builder $s) => $s->live()->whereHas('plan', fn (Builder $p) => $p->where('features->featured_tier', '>', 0)))
            ->when($sector, fn (Builder $q) => $q->whereIn('sector_id', $sector->selfAndChildIds()))
            ->with(['sector', 'logo', 'photos', 'locations.area', 'site', 'subscriptions' => fn ($s) => $s->live()->with('plan')])
            ->get();

        $hour = now()->format('Y-m-d-H');

        return $businesses
            ->map(fn (Business $b) => ['business' => $b, 'tier' => $this->tier($b), 'turn' => crc32($b->id.'|'.$hour)])
            ->filter(fn ($row) => $row['tier'] > 0)
            ->sort(fn ($a, $b) => [$b['tier'], $a['turn']] <=> [$a['tier'], $b['turn']])
            ->take($limit)
            ->map(fn ($row) => Present::featured($row['business']) + [
                'tier' => $row['tier'],
                'has_website' => (bool) $row['business']->site?->setRelation('business', $row['business'])->isOnline(),
            ])
            ->values()->all();
    }

    private function tier(Business $b): int
    {
        /** @var Subscription|null $live */
        $live = $b->subscriptions->first();

        return (int) ($live?->plan?->feature('featured_tier') ?? 0);
    }
}
