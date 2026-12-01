<?php

namespace App\Services\Billing;

use App\Models\Billing\Subscription;

/**
 * Which listings show the "Supporting business" badge (a plan perk). Looked up once per request,
 * so a list of places costs one query. The badge never changes the order of places or reviews.
 */
class SupporterBadges
{
    public static function has(int $businessId): bool
    {
        $request = request();
        $ids = $request->attributes->get('supporter_badges');
        if ($ids === null) {
            $ids = Subscription::live()->with('plan')->get()
                ->filter(fn (Subscription $s) => (bool) $s->plan?->feature('badge'))
                ->pluck('business_id')->flip()->all();
            $request->attributes->set('supporter_badges', $ids);
        }

        return isset($ids[$businessId]);
    }
}
