<?php

namespace App\Support;

use App\Models\Directory\Business;
use App\Models\Media;

/**
 * The building blocks of a business website. A site is an ordered list of sections:
 *   { key, on, page, data }
 * Words owners type can be given in English, Bahasa Melayu and Chinese ({ en, ms, zh }); English is the fallback.
 * Some sections only hold a heading because their content comes from the listing (hours, reviews, promotions).
 */
final class SiteSections
{
    /** section key => what it holds, the editor label, and the translatable text fields with their length limits */
    public const SECTIONS = [
        'hero' => ['label' => 'Welcome banner', 'text' => ['tagline' => 140]],
        'about' => ['label' => 'About us', 'text' => ['heading' => 60, 'body' => 3000]],
        'offerings' => ['label' => 'Menu, products or services', 'text' => ['heading' => 60]],
        'gallery' => ['label' => 'Photo gallery', 'text' => ['heading' => 60]],
        'promotions' => ['label' => 'Promotions', 'text' => ['heading' => 60]],
        'hours' => ['label' => 'Opening hours and map', 'text' => ['heading' => 60]],
        'reviews' => ['label' => 'Reviews', 'text' => ['heading' => 60]],
        'faq' => ['label' => 'Questions and answers', 'text' => ['heading' => 60]],
        'contact' => ['label' => 'Contact us', 'text' => ['heading' => 60, 'note' => 300]],
    ];

    /** Pages sections can be placed on when the plan allows more than one. */
    public const PAGES = ['home', 'menu', 'gallery', 'about', 'contact'];

    /** Colour presets the templates choose from. */
    public const COLORS = ['pandan', 'satay', 'marigold', 'gula', 'santan', 'laut'];

    /** The main button on the welcome banner. */
    public const BUTTONS = ['whatsapp', 'call', 'directions', 'email', 'website'];

    public const MAX_OFFERINGS = 40;

    public const MAX_GALLERY = 24;

    public const MAX_FAQ = 15;

    /** Validation rules for `{prefix}.sections`, built for the sections actually sent. */
    public static function rules(array $sections, string $prefix = 'sections'): array
    {
        $rules = [
            $prefix => ['required', 'array', 'min:1', 'max:'.count(self::SECTIONS)],
            "{$prefix}.*" => ['required', 'array'],
            "{$prefix}.*.key" => ['required', 'string', 'distinct', 'in:'.implode(',', array_keys(self::SECTIONS))],
            "{$prefix}.*.on" => ['required', 'boolean'],
            "{$prefix}.*.page" => ['nullable', 'string', 'in:'.implode(',', self::PAGES)],
            "{$prefix}.*.data" => ['nullable', 'array'],
        ];

        foreach (array_values($sections) as $i => $section) {
            $key = is_array($section) ? ($section['key'] ?? null) : null;
            if (! is_string($key) || ! isset(self::SECTIONS[$key])) {
                continue;
            }
            $p = "{$prefix}.{$i}.data";
            foreach (self::SECTIONS[$key]['text'] as $field => $max) {
                $rules += self::textRules("{$p}.{$field}", $max, $key === 'about' && $field === 'body' && ! empty($section['on']));
            }
            $rules += match ($key) {
                'hero' => [
                    "{$p}.button" => ['nullable', 'string', 'in:'.implode(',', self::BUTTONS)],
                    "{$p}.image" => ['nullable', 'string', 'max:40'],
                ],
                'offerings' => [
                    "{$p}.items" => ['nullable', 'array', 'max:'.self::MAX_OFFERINGS],
                    "{$p}.items.*.price" => ['nullable', 'string', 'max:30'],
                    "{$p}.items.*.image" => ['nullable', 'string', 'max:40'],
                    ...self::textRules("{$p}.items.*.name", 80, true),
                    ...self::textRules("{$p}.items.*.description", 240),
                ],
                'gallery' => [
                    "{$p}.images" => ['nullable', 'array', 'max:'.self::MAX_GALLERY],
                    "{$p}.images.*" => ['string', 'max:40', 'distinct'],
                ],
                'faq' => [
                    "{$p}.items" => ['nullable', 'array', 'max:'.self::MAX_FAQ],
                    ...self::textRules("{$p}.items.*.question", 160, true),
                    ...self::textRules("{$p}.items.*.answer", 800, true),
                ],
                'contact' => [
                    "{$p}.show" => ['nullable', 'array'],
                    "{$p}.show.*" => ['string', 'in:'.implode(',', Business::CONTACT_KEYS)],
                ],
                default => [],
            };
        }

        return $rules;
    }

    /** Friendly wording for the rules above. */
    public static function messages(string $prefix = 'sections'): array
    {
        return [
            "{$prefix}.*.key.distinct" => 'Each section can only be added once.',
            "{$prefix}.*.data.body.en.required" => 'Write a few lines about the business, or switch the About Us section off.',
            "{$prefix}.*.data.items.*.name.en.required" => 'Give every item a name.',
            "{$prefix}.*.data.items.*.question.en.required" => 'Write the question.',
            "{$prefix}.*.data.items.*.answer.en.required" => 'Write the answer.',
            "{$prefix}.*.data.items.max" => 'That is the most items this section can hold.',
            "{$prefix}.*.data.images.max" => 'That is the most photos the gallery can hold.',
        ];
    }

    /**
     * Keep only what each section may hold, in the order sent, with every section key present once.
     * Missing sections (from the template) are added switched off, so owners can turn them on later.
     *
     * @param  array<int, array<string, mixed>>  $sections  validated input
     * @param  string[]  $allowed  the template's section keys, in their starting order
     * @return array<int, array{key: string, on: bool, page: string, data: array<string, mixed>}>
     */
    public static function normalise(array $sections, array $allowed): array
    {
        $out = [];
        foreach ($sections as $section) {
            $key = $section['key'];
            if (! in_array($key, $allowed, true)) {
                continue;
            }
            $out[$key] = ['key' => $key, 'on' => (bool) $section['on'], 'page' => $key === 'hero' ? 'home' : ($section['page'] ?? 'home'), 'data' => self::cleanData($key, $section['data'] ?? [])];
        }
        foreach ($allowed as $key) {
            $out[$key] ??= ['key' => $key, 'on' => false, 'page' => 'home', 'data' => []];
        }
        // the welcome banner always opens the site
        $hero = $out['hero'] ?? null;
        unset($out['hero']);

        return array_values($hero ? ['hero' => $hero] + $out : $out);
    }

    /** A fresh set of sections for a template: the template's order, the common ones switched on. */
    public static function starter(array $allowed): array
    {
        $on = ['hero', 'about', 'offerings', 'hours', 'contact'];

        return self::normalise(array_map(fn ($key) => ['key' => $key, 'on' => in_array($key, $on, true), 'page' => 'home', 'data' => []], $allowed), $allowed);
    }

    /** @return string[] every photo id the sections point at */
    public static function imageIds(array $sections): array
    {
        $ids = [];
        foreach ($sections as $s) {
            $data = $s['data'] ?? [];
            match ($s['key']) {
                'hero' => $ids[] = $data['image'] ?? null,
                'offerings' => array_push($ids, ...array_map(fn ($i) => $i['image'] ?? null, $data['items'] ?? [])),
                'gallery' => array_push($ids, ...($data['images'] ?? [])),
                default => null,
            };
        }

        return array_values(array_unique(array_filter($ids)));
    }

    /** @return array{sections: int, pages: int} what a set of sections uses, to check against the plan */
    public static function usage(array $sections): array
    {
        $on = array_filter($sections, fn ($s) => $s['on']);

        return ['sections' => count($on), 'pages' => count(array_unique(array_map(fn ($s) => $s['page'] ?? 'home', $on))) ?: 1];
    }

    /**
     * The public shape: only sections switched on, words in the reader's language (English when missing),
     * photos as media objects, grouped by page in the order the owner chose.
     *
     * @param  array<string, Media>  $media  keyed by ulid
     * @return array<int, array{key: string, sections: array<int, array<string, mixed>>}>
     */
    public static function present(array $sections, array $media, string $locale): array
    {
        $pages = [];
        foreach ($sections as $s) {
            if (! $s['on']) {
                continue;
            }
            $page = $s['page'] ?? 'home';
            $pages[$page] ??= ['key' => $page, 'sections' => []];
            $pages[$page]['sections'][] = ['key' => $s['key'], ...self::presentData($s['key'], $s['data'] ?? [], $media, $locale)];
        }
        // home first, then the others in the fixed page order
        uksort($pages, fn ($a, $b) => array_search($a, self::PAGES, true) <=> array_search($b, self::PAGES, true));

        return array_values($pages);
    }

    // ---- helpers ------------------------------------------------------------------

    private static function textRules(string $field, int $max, bool $required = false): array
    {
        return [
            $field => ['nullable', 'array'],
            "{$field}.en" => [$required ? 'required' : 'nullable', 'string', "max:{$max}"],
            "{$field}.ms" => ['nullable', 'string', "max:{$max}"],
            "{$field}.zh" => ['nullable', 'string', "max:{$max}"],
        ];
    }

    private static function text(mixed $value): ?array
    {
        if (! is_array($value)) {
            return null;
        }
        $out = array_filter(array_map(fn ($v) => is_string($v) ? trim($v) : null, array_intersect_key($value, array_flip(['en', 'ms', 'zh']))), fn ($v) => $v !== null && $v !== '');

        return $out ?: null;
    }

    private static function cleanData(string $key, array $data): array
    {
        $out = [];
        foreach (array_keys(self::SECTIONS[$key]['text']) as $field) {
            if ($t = self::text($data[$field] ?? null)) {
                $out[$field] = $t;
            }
        }

        return $out + match ($key) {
            'hero' => array_filter(['button' => $data['button'] ?? null, 'image' => $data['image'] ?? null]),
            'offerings' => ['items' => array_values(array_map(fn ($i) => array_filter([
                'name' => self::text($i['name'] ?? null),
                'description' => self::text($i['description'] ?? null),
                'price' => filled($i['price'] ?? null) ? trim($i['price']) : null,
                'image' => $i['image'] ?? null,
            ]), $data['items'] ?? []))],
            'gallery' => ['images' => array_values($data['images'] ?? [])],
            'faq' => ['items' => array_values(array_map(fn ($i) => ['question' => self::text($i['question'] ?? null), 'answer' => self::text($i['answer'] ?? null)], $data['items'] ?? []))],
            'contact' => ['show' => array_values(array_unique($data['show'] ?? []))],
            default => [],
        };
    }

    private static function say(?array $text, string $locale): ?string
    {
        return $text[$locale] ?? $text['en'] ?? null;
    }

    private static function presentData(string $key, array $data, array $media, string $locale): array
    {
        $words = [];
        foreach (array_keys(self::SECTIONS[$key]['text']) as $field) {
            $words[$field] = self::say($data[$field] ?? null, $locale);
        }
        $photo = fn (?string $id) => $id && isset($media[$id]) ? $media[$id]->toPublic() : null;

        return $words + match ($key) {
            'hero' => ['button' => $data['button'] ?? null, 'image' => $photo($data['image'] ?? null)],
            'offerings' => ['items' => array_map(fn ($i) => [
                'name' => self::say($i['name'] ?? null, $locale),
                'description' => self::say($i['description'] ?? null, $locale),
                'price' => $i['price'] ?? null,
                'image' => $photo($i['image'] ?? null),
            ], $data['items'] ?? [])],
            'gallery' => ['images' => array_values(array_filter(array_map($photo, $data['images'] ?? [])))],
            'faq' => ['items' => array_map(fn ($i) => ['question' => self::say($i['question'] ?? null, $locale), 'answer' => self::say($i['answer'] ?? null, $locale)], $data['items'] ?? [])],
            'contact' => ['show' => $data['show'] ?? []],
            default => [],
        };
    }
}
