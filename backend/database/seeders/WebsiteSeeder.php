<?php

namespace Database\Seeders;

use App\Models\Billing\Plan;
use App\Models\Site\SiteTemplate;
use Illuminate\Database\Seeder;

/**
 * Business websites: the first four templates, website perks on the existing plans, and the Signature plan.
 * Safe to run again: it only adds what is missing and never overwrites prices or perks staff have changed.
 */
class WebsiteSeeder extends Seeder
{
    // key => [name, description, starter?, sections in their starting order, colour presets]
    private const TEMPLATES = [
        'warung' => ['Warung', 'For food stalls, cafes and restaurants: the menu and opening hours come first.', true,
            ['hero', 'offerings', 'hours', 'about', 'gallery', 'promotions', 'reviews', 'faq', 'contact'], ['satay', 'marigold', 'pandan', 'gula']],
        'kedai' => ['Kedai', 'For shops: products, promotions and how to find the shop.', true,
            ['hero', 'promotions', 'offerings', 'about', 'gallery', 'hours', 'reviews', 'faq', 'contact'], ['pandan', 'laut', 'satay', 'santan']],
        'servis' => ['Servis', 'For services such as plumbers, salons and workshops: what you do, where you go and a quick WhatsApp quote.', false,
            ['hero', 'offerings', 'about', 'reviews', 'faq', 'gallery', 'hours', 'promotions', 'contact'], ['laut', 'pandan', 'gula', 'satay']],
        'venue' => ['Venue & Acara', 'For halls, homestays and event organisers: photos, packages and booking enquiries.', false,
            ['hero', 'gallery', 'offerings', 'about', 'promotions', 'reviews', 'hours', 'faq', 'contact'], ['gula', 'marigold', 'laut', 'pandan']],
    ];

    // plan slug => website perks (added only where the plan doesn't have them yet)
    private const PERKS = [
        'free' => ['website' => false, 'site_all_templates' => false, 'site_sections' => 0, 'site_pages' => 1, 'featured_tier' => 0],
        'basic' => ['website' => true, 'site_all_templates' => false, 'site_sections' => 5, 'site_pages' => 1, 'featured_tier' => 0],
        'pro' => ['website' => true, 'site_all_templates' => true, 'site_sections' => 9, 'site_pages' => 1, 'featured_tier' => 0],
        'premium' => ['website' => true, 'site_all_templates' => true, 'site_sections' => 9, 'site_pages' => 3, 'featured_tier' => 2],
        'signature' => ['website' => true, 'site_all_templates' => true, 'site_sections' => 9, 'site_pages' => 5, 'featured_tier' => 3],
    ];

    public function run(): void
    {
        $position = 0;
        foreach (self::TEMPLATES as $key => [$name, $description, $starter, $sections, $colors]) {
            SiteTemplate::firstOrCreate(['key' => $key], [
                'name' => ['en' => $name],
                'description' => ['en' => $description],
                'is_starter' => $starter,
                'sections' => $sections,
                'colors' => $colors,
                'position' => $position++,
            ]);
        }

        // a top plan for about RM10 a day; staff can change the price and perks under Billing > Plans
        if (Plan::query()->exists()) {
            Plan::firstOrCreate(['slug' => 'signature'], [
                'name' => ['en' => 'Signature'],
                'description' => ['en' => 'Everything in Premium, a multi-page website, the top of the Featured strip and a design review every month.'],
                'price_sen' => 29900,
                'interval' => 'month',
                'features' => ['max_photos' => 40, 'badge' => true, 'stats' => true, 'slot_discount_percent' => 30],
                'position' => (int) Plan::max('position') + 1,
            ]);
        }

        foreach (self::PERKS as $slug => $perks) {
            $plan = Plan::where('slug', $slug)->first();
            if (! $plan) {
                continue;
            }
            $features = $plan->features ?? [];
            $missing = array_diff_key($perks, $features);
            if ($missing) {
                $plan->update(['features' => $features + $missing]);
            }
        }
    }
}
