<?php

namespace App\Http\Resources\News;

use App\Http\Resources\Directory\Present;
use App\Models\Directory\Business;
use App\Models\News\Article;
use App\Models\News\ArticleSource;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A story as readers see it. Cards (lists) leave out the body; ->full() adds the body,
 * sources and public corrections. Staff-only details (notes, drafts, who verified) never appear.
 *
 * @mixin Article
 */
class PublicArticleResource extends JsonResource
{
    private bool $full = false;

    public function full(): static
    {
        $this->full = true;

        return $this;
    }

    public function toArray(Request $request): array
    {
        // A story is shown wholly in one language: the reader's when it has been translated, otherwise English.
        $lang = $this->contentLanguage();
        $data = [
            'slug' => $this->slug,
            'lang' => $lang,
            'languages' => $this->availableLanguages(),
            'title' => $this->getTranslation('title', $lang),
            'excerpt' => $this->getTranslation('excerpt', $lang, false) ?: null,
            'truth_label' => $this->truth_label,
            'is_breaking' => $this->is_breaking,
            // paid for or arranged with a business: always shown as "Promotion"
            'is_promotion' => (bool) $this->is_promotion,
            'reading_minutes' => $this->reading_minutes,
            'published_at' => $this->published_at?->toIso8601String(),
            'corrected_at' => $this->corrected_at?->toIso8601String(),
            // partner stories are filed under the Partner Desk; readers see the partner's name
            'author' => ['name' => $this->api_partner_id ? ($this->partner?->creditName() ?? 'Cendol Satay') : ($this->author?->name ?? 'Cendol Satay')],
            'category' => $this->category ? [
                'slug' => $this->category->slug, 'name' => $this->category->getTranslation('name', app()->getLocale()), 'color' => $this->category->color,
            ] : null,
            'area' => $this->area ? ['slug' => $this->area->slug, 'name' => $this->area->getTranslation('name', app()->getLocale())] : null,
            'cover' => $this->cover?->toPublic(),
        ];

        if ($this->full) {
            $data += [
                'body' => $this->getTranslation('body', $lang, false) ?: null,
                'tags' => $this->tags->map(fn ($t) => ['name' => $t->name, 'slug' => $t->slug])->all(),
                // places in the story that readers can visit (hidden ones are left out)
                'businesses' => $this->businesses->filter(fn (Business $b) => $b->status === Business::ACTIVE)
                    ->map(fn (Business $b) => Present::featured($b))->values()->all(),
                'sources' => $this->sources->map(fn ($s) => [
                    'kind' => ArticleSource::KINDS[$s->kind] ?? $s->kind, 'label' => $s->label, 'url' => $s->url,
                ])->all(),
                'corrections' => $this->corrections->map(fn ($c) => [
                    'note' => $c->change_note, 'at' => $c->created_at?->toIso8601String(),
                ])->all(),
                // a story from a partner: credited to them, and search engines are pointed to their original
                'origin' => $this->api_partner_id && $this->partner ? ['name' => $this->partner->creditName(), 'url' => $this->canonical_url] : null,
                'updated_at' => $this->updated_at?->toIso8601String(),
            ];
        }

        return $data;
    }
}
