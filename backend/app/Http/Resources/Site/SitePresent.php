<?php

namespace App\Http\Resources\Site;

use App\Models\Site\BusinessSite;
use App\Models\Site\SiteTemplate;
use App\Support\SiteSections;
use App\Support\Translations;

/** Business websites and templates as owners and staff see them (raw, every language, for editing). */
final class SitePresent
{
    public static function template(SiteTemplate $t, ?bool $available = null, bool $admin = false): array
    {
        $locale = $admin ? 'en' : app()->getLocale();
        $data = [
            'key' => $t->key,
            'name' => $t->getTranslation('name', $locale),
            'description' => $t->getTranslation('description', $locale) ?: null,
            'sections' => $t->sections,
            'colors' => $t->colors,
            'is_starter' => $t->is_starter,
            'preview' => $t->preview?->toPublic(),
        ];
        if ($available !== null) {
            $data['available'] = $available;
        }
        if ($admin) {
            $data += [
                'is_active' => $t->is_active,
                'position' => $t->position,
                'sites_count' => $t->sites_count ?? null,
                'translations' => Translations::present($t, ['name', 'description']),
            ];
        }

        return $data;
    }

    public static function site(BusinessSite $s, bool $admin = false): array
    {
        $business = $s->business;
        $data = [
            'id' => $s->ulid,
            'template' => $s->template?->key,
            'color' => $s->color,
            'status' => $s->status,
            'review' => $s->review,
            'state' => $s->state(),
            'review_note' => $s->review_note,
            'is_custom' => $s->is_custom,
            'is_online' => $s->isOnline(),
            'path' => $business ? "/site/{$business->slug}" : null,
            'sections' => $s->draft['sections'] ?? [],
            'usage' => SiteSections::usage($s->draft['sections'] ?? []),
            'has_pending' => $s->pending !== null,
            'views' => $s->views,
            'submitted_at' => $s->submitted_at?->toIso8601String(),
            'reviewed_at' => $s->reviewed_at?->toIso8601String(),
            'published_at' => $s->published_at?->toIso8601String(),
            'updated_at' => $s->updated_at?->toIso8601String(),
        ];
        if ($admin) {
            $plan = $business?->currentPlan();
            $data += [
                'business' => $business ? ['id' => $business->ulid, 'name' => $business->displayName(), 'slug' => $business->slug, 'status' => $business->status] : null,
                'plan' => $plan ? ['slug' => $plan->slug, 'name' => $plan->getTranslation('name', 'en')] : null,
                'pending' => $s->pending,
                'published' => $s->published,
                'submitted_by' => $s->submitter?->name,
                'reviewed_by' => $s->reviewer?->name,
            ];
        }

        return $data;
    }

    /** What the editor needs to build its forms. */
    public static function schema(): array
    {
        return [
            'sections' => collect(SiteSections::SECTIONS)->map(fn ($s, $key) => ['key' => $key, 'label' => __($s['label']), 'text' => $s['text']])->values()->all(),
            'pages' => SiteSections::PAGES,
            'colors' => SiteSections::COLORS,
            'buttons' => SiteSections::BUTTONS,
            'max' => ['offerings' => SiteSections::MAX_OFFERINGS, 'gallery' => SiteSections::MAX_GALLERY, 'faq' => SiteSections::MAX_FAQ],
        ];
    }
}
