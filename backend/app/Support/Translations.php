<?php

namespace App\Support;

use Illuminate\Database\Eloquent\Model;

/**
 * Staff-written translations of names and short texts, sent by the admin as
 * `translations: { ms: { name, description }, zh: { … } }` and returned the same way.
 * English is the source language and is saved separately; a blank translation means
 * "no translation", so readers get the English.
 */
class Translations
{
    /** Languages other than English that staff can translate into. */
    public static function locales(): array
    {
        return array_values(array_diff(config('app.locales', ['en']), ['en']));
    }

    /** The language's name as staff see it in the (English) admin, for messages. */
    public static function label(string $locale): string
    {
        return match ($locale) {
            'ms' => 'Bahasa Melayu',
            'zh' => 'Chinese',
            default => strtoupper($locale),
        };
    }

    /**
     * Validation rules for the translated fields, e.g. ['name' => 60, 'description' => 300].
     *
     * @param  array<string, int>  $fields  field => max length
     */
    public static function rules(array $fields): array
    {
        $rules = ['translations' => ['sometimes', 'nullable', 'array']];
        foreach (self::locales() as $locale) {
            $rules["translations.{$locale}"] = ['sometimes', 'nullable', 'array'];
            foreach ($fields as $field => $max) {
                $rules["translations.{$locale}.{$field}"] = ['nullable', 'string', "max:{$max}"];
            }
        }

        return $rules;
    }

    /**
     * Saves the translations that were sent. Fields left out are kept; blank ones are removed.
     *
     * @param  list<string>  $fields
     */
    public static function apply(Model $model, array $data, array $fields): void
    {
        if (! is_array($data['translations'] ?? null)) {
            return;
        }
        foreach (self::locales() as $locale) {
            $sent = $data['translations'][$locale] ?? null;
            if (! is_array($sent)) {
                continue;
            }
            foreach ($fields as $field) {
                if (! array_key_exists($field, $sent)) {
                    continue;
                }
                $value = trim((string) $sent[$field]);
                if ($value === '') {
                    $model->forgetTranslation($field, $locale);
                } else {
                    $model->setTranslation($field, $locale, $value);
                }
            }
        }
    }

    /**
     * The saved translations, for the admin forms: { ms: { name: "…" | null, … }, zh: { … } }.
     *
     * @param  list<string>  $fields
     */
    public static function present(Model $model, array $fields): array
    {
        $out = [];
        foreach (self::locales() as $locale) {
            foreach ($fields as $field) {
                $value = $model->getTranslation($field, $locale, false);
                $out[$locale][$field] = filled($value) ? $value : null;
            }
        }

        return $out;
    }
}
