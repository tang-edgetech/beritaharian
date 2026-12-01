<?php

namespace Database\Seeders;

use App\Models\Billing\AdSlot;
use App\Models\Billing\Plan;
use Illuminate\Database\Seeder;

/**
 * Starter plans and promotion slots. The prices are placeholders to change in
 * Admin › Finance › Plans and Promotion slots before taking real orders.
 */
class MonetisationSeeder extends Seeder
{
    // slug => [name, description, price RM, features]
    private const PLANS = [
        'free' => ['Free', 'Every listing: details, hours, map, reviews and owner replies.', 0, ['max_photos' => 6, 'badge' => false, 'stats' => false, 'slot_discount_percent' => 0]],
        'basic' => ['Basic', 'More photos and a "Supporting business" badge.', 29, ['max_photos' => 12, 'badge' => true, 'stats' => false, 'slot_discount_percent' => 0]],
        'pro' => ['Pro', 'Everything in Basic, page-view stats and 10% off promotions.', 79, ['max_photos' => 20, 'badge' => true, 'stats' => true, 'slot_discount_percent' => 10]],
        'premium' => ['Premium', 'Everything in Pro, the most photos and 25% off promotions.', 199, ['max_photos' => 30, 'badge' => true, 'stats' => true, 'slot_discount_percent' => 25]],
    ];

    // slug => [name, description, kind, scope, price per day RM, capacity, min days, max days]
    private const SLOTS = [
        'home_top' => ['Home page: sponsored place', 'A "Sponsored" card on the home page.', 'card', 'none', 40, 2, 1, 30],
        'sector_top' => ['Top of a Places section', 'A "Sponsored" card above the list in one section, e.g. Food & drink.', 'card', 'sector', 15, 2, 3, 60],
        'area_top' => ['Top of an area', 'A "Sponsored" card above the list of places in one area, e.g. Jonker Street.', 'card', 'area', 10, 2, 3, 60],
        'shoutout_strip' => ['Shout-out', 'One line of text in the shout-out strip on the home page and Places, e.g. an opening or a promotion.', 'shoutout', 'none', 8, 5, 1, 14],
    ];

    public function run(): void
    {
        $position = 0;
        foreach (self::PLANS as $slug => [$name, $description, $price, $features]) {
            Plan::firstOrCreate(['slug' => $slug], [
                'name' => ['en' => $name],
                'description' => ['en' => $description],
                'price_sen' => $price * 100,
                'interval' => 'month',
                'features' => $features,
                'is_default' => $slug === 'free',
                'position' => $position++,
            ]);
        }

        $position = 0;
        foreach (self::SLOTS as $slug => [$name, $description, $kind, $scope, $price, $capacity, $min, $max]) {
            AdSlot::firstOrCreate(['slug' => $slug], [
                'name' => ['en' => $name],
                'description' => ['en' => $description],
                'kind' => $kind,
                'scope' => $scope,
                'price_per_day_sen' => $price * 100,
                'capacity' => $capacity,
                'min_days' => $min,
                'max_days' => $max,
                'position' => $position++,
            ]);
        }
    }
}
