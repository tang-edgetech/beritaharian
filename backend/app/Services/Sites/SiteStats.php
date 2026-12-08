<?php

namespace App\Services\Sites;

use App\Models\Site\BusinessSite;
use App\Support\SiteSections;
use Illuminate\Support\Facades\DB;

/**
 * Daily counts for a business website: visits, taps on WhatsApp / call / directions, and how many
 * visits reached each section. Counting uses plain queries so it never refreshes the site's cache.
 */
class SiteStats
{
    public const TAPS = ['whatsapp' => 'whatsapp', 'call' => 'calls', 'directions' => 'directions'];

    /** Sections that can be counted (the banner at the top is seen on every visit, so it isn't). */
    public static function countedSections(): array
    {
        return array_values(array_diff(array_keys(SiteSections::SECTIONS), ['hero']));
    }

    public function visit(BusinessSite $site): void
    {
        $site->newQuery()->whereKey($site->id)->increment('views');
        $this->bump($site, 'visits');
    }

    public function tap(BusinessSite $site, string $kind): void
    {
        $this->bump($site, self::TAPS[$kind]);
    }

    /** @param string[] $sections */
    public function sections(BusinessSite $site, array $sections): void
    {
        $day = today()->toDateString();
        foreach (array_unique(array_intersect($sections, self::countedSections())) as $section) {
            DB::table('site_daily_sections')->insertOrIgnore(['business_site_id' => $site->id, 'day' => $day, 'section' => $section, 'views' => 0]);
            DB::table('site_daily_sections')->where(['business_site_id' => $site->id, 'day' => $day, 'section' => $section])->increment('views');
        }
    }

    /** The last $days days for the owner's Stats tab and admin: totals, one row per day, and sections by views. */
    public function summary(BusinessSite $site, int $days = 30): array
    {
        $from = today()->subDays($days - 1);
        $rows = DB::table('site_daily_stats')->where('business_site_id', $site->id)->where('day', '>=', $from->toDateString())
            ->get()->keyBy(fn ($r) => substr((string) $r->day, 0, 10));

        $daily = [];
        for ($d = $from->copy(); $d->lte(today()); $d->addDay()) {
            $row = $rows[$d->toDateString()] ?? null;
            $daily[] = [
                'day' => $d->toDateString(),
                'visits' => (int) ($row->visits ?? 0),
                'whatsapp' => (int) ($row->whatsapp ?? 0),
                'calls' => (int) ($row->calls ?? 0),
                'directions' => (int) ($row->directions ?? 0),
            ];
        }
        $totals = [];
        foreach (['visits', 'whatsapp', 'calls', 'directions'] as $key) {
            $totals[$key] = array_sum(array_column($daily, $key));
        }

        $sections = DB::table('site_daily_sections')->where('business_site_id', $site->id)->where('day', '>=', $from->toDateString())
            ->selectRaw('section, sum(views) as views')->groupBy('section')->orderByDesc('views')->get()
            ->map(fn ($r) => [
                'key' => $r->section,
                'label' => SiteSections::SECTIONS[$r->section]['label'] ?? $r->section, // English; the site and admin translate it
                'views' => (int) $r->views,
                // share of visits that reached this section
                'percent' => $totals['visits'] ? min(100, (int) round($r->views / $totals['visits'] * 100)) : 0,
            ])->values()->all();

        return [
            'status' => $site->status,
            'days' => $days,
            'totals' => $totals,
            'daily' => $daily,
            'sections' => $sections,
            'all_time_visits' => (int) $site->views,
        ];
    }

    private function bump(BusinessSite $site, string $column): void
    {
        $day = today()->toDateString();
        DB::table('site_daily_stats')->insertOrIgnore(['business_site_id' => $site->id, 'day' => $day]);
        DB::table('site_daily_stats')->where(['business_site_id' => $site->id, 'day' => $day])->increment($column);
    }
}
