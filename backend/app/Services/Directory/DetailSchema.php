<?php

namespace App\Services\Directory;

use App\Models\Directory\Sector;
use App\Support\Translations;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * The extra details a sector asks for (halal, cuisine, star rating...). The sector stores a list of
 * fields; a business stores the answers in businesses.details. This class checks both.
 *
 * Each field may carry staff-written translations of its label, unit and option texts:
 * `translations: { ms: { label, unit, options: { "Malay": "Melayu" } }, zh: {...} }`.
 * Option values stay the English text (they are saved on places and used in filter addresses);
 * only what readers see is translated.
 */
class DetailSchema
{
    /** Checks the field list a moderator builds for a sector. */
    public static function cleanFields(?array $fields): array
    {
        $clean = [];
        $keys = [];
        foreach ($fields ?? [] as $i => $field) {
            $label = trim((string) ($field['label'] ?? ''));
            $key = Str::slug((string) (($field['key'] ?? '') ?: $label), '_');
            $type = $field['type'] ?? null;
            if ($label === '' || $key === '') {
                throw ValidationException::withMessages(["fields.{$i}.label" => 'Every detail needs a name.']);
            }
            if (in_array($key, $keys, true)) {
                throw ValidationException::withMessages(["fields.{$i}.label" => "Two details are called “{$label}”. Please give each a different name."]);
            }
            if (! in_array($type, Sector::FIELD_TYPES, true)) {
                throw ValidationException::withMessages(["fields.{$i}.type" => 'Please choose what kind of answer this detail takes.']);
            }
            $options = collect($field['options'] ?? [])->map(fn ($o) => trim((string) $o))->filter()->unique()->values()->all();
            if (in_array($type, ['select', 'multiselect'], true) && count($options) < 2) {
                throw ValidationException::withMessages(["fields.{$i}.options" => "Give “{$label}” at least two choices."]);
            }
            $keys[] = $key;
            $clean[] = array_filter([
                'key' => $key,
                'label' => Str::limit($label, 60, ''),
                'type' => $type,
                'options' => in_array($type, ['select', 'multiselect'], true) ? $options : null,
                'unit' => isset($field['unit']) && trim((string) $field['unit']) !== '' && $type === 'number' ? Str::limit(trim($field['unit']), 20, '') : null,
                'filterable' => (bool) ($field['filterable'] ?? false) && in_array($type, ['boolean', 'select', 'multiselect'], true),
                'translations' => self::cleanTranslations($field['translations'] ?? null, $type, $options) ?: null,
            ], fn ($v) => $v !== null);
        }

        return $clean;
    }

    /** Keeps the translated label, unit and option texts that are filled in; unknown options and languages are dropped. */
    private static function cleanTranslations(mixed $sent, string $type, array $options): array
    {
        if (! is_array($sent)) {
            return [];
        }
        // characters, not display width (Str::limit would cut Chinese to half)
        $text = fn (mixed $v, int $max) => is_scalar($v) ? trim(mb_substr(trim((string) $v), 0, $max)) : '';
        $out = [];
        foreach (Translations::locales() as $locale) {
            $one = $sent[$locale] ?? null;
            if (! is_array($one)) {
                continue;
            }
            $labels = [];
            if (in_array($type, ['select', 'multiselect'], true) && is_array($one['options'] ?? null)) {
                foreach ($one['options'] as $value => $label) {
                    $label = $text($label, 60);
                    if ($label !== '' && in_array((string) $value, $options, true)) {
                        $labels[(string) $value] = $label;
                    }
                }
            }
            $clean = array_filter([
                'label' => $text($one['label'] ?? '', 60),
                'unit' => $type === 'number' ? $text($one['unit'] ?? '', 20) : '',
                'options' => $labels,
            ], fn ($v) => $v !== '' && $v !== []);
            if ($clean) {
                $out[$locale] = $clean;
            }
        }

        return $out;
    }

    /**
     * One field as readers see it in the current language: translated label and unit (English when
     * there is no translation), `option_labels` mapping each option value to its text, no `translations`.
     */
    public static function localize(array $field, ?string $locale = null): array
    {
        $t = $field['translations'][$locale ?? app()->getLocale()] ?? [];
        unset($field['translations']);
        if (filled($t['label'] ?? null)) {
            $field['label'] = $t['label'];
        }
        if (filled($t['unit'] ?? null)) {
            $field['unit'] = $t['unit'];
        }
        if (isset($field['options'])) {
            $labels = [];
            foreach ($field['options'] as $option) {
                $labels[$option] = $t['options'][$option] ?? $option;
            }
            $field['option_labels'] = (object) $labels;
        }

        return $field;
    }

    /**
     * For the language seeders: fills translations that are still empty, by field key, e.g.
     * ['cuisine' => ['label' => 'Masakan', 'options' => ['Malay' => 'Melayu']]]. Never touches the English
     * or a translation staff already wrote. Returns whether anything changed (the caller saves).
     */
    public static function fillMissingTranslations(Sector $sector, string $locale, array $byKey): bool
    {
        $changed = false;
        $fields = $sector->ownFields();
        foreach ($fields as &$field) {
            $want = $byKey[$field['key']] ?? null;
            if (! $want) {
                continue;
            }
            $have = $field['translations'][$locale] ?? [];
            foreach (['label', 'unit'] as $part) {
                if (isset($want[$part]) && blank($have[$part] ?? null) && ($part === 'label' || $field['type'] === 'number')) {
                    $have[$part] = $want[$part];
                    $changed = true;
                }
            }
            foreach ($want['options'] ?? [] as $value => $text) {
                if (in_array((string) $value, $field['options'] ?? [], true) && blank($have['options'][$value] ?? null)) {
                    $have['options'][$value] = $text;
                    $changed = true;
                }
            }
            if ($have) {
                $field['translations'][$locale] = $have;
            }
        }
        unset($field);
        if ($changed) {
            $sector->attribute_schema = $fields;
        }

        return $changed;
    }

    /** The sector's fields as readers see them in the current language. */
    public static function publicFields(Sector $sector): array
    {
        return array_map(fn (array $field) => self::localize($field), $sector->fields());
    }

    /** Checks a business's answers against its sector. Unknown keys are dropped, blanks left out. */
    public static function cleanValues(Sector $sector, ?array $values, string $prefix = 'details'): array
    {
        $clean = [];
        foreach ($sector->fields() as $field) {
            $key = $field['key'];
            $value = $values[$key] ?? null;
            if ($value === null || $value === '' || $value === []) {
                continue;
            }
            $error = fn () => throw ValidationException::withMessages(["{$prefix}.{$key}" => __('Please check “:label”.', ['label' => self::localize($field)['label']])]);
            $clean[$key] = match ($field['type']) {
                'boolean' => is_bool($value) || in_array($value, [0, 1, '0', '1', 'true', 'false'], true) ? filter_var($value, FILTER_VALIDATE_BOOLEAN) : $error(),
                'number' => is_numeric($value) ? $value + 0 : $error(),
                'text' => is_string($value) && mb_strlen($value) <= 200 ? trim($value) : $error(),
                'select' => in_array($value, $field['options'] ?? [], true) ? $value : $error(),
                'multiselect' => is_array($value) && ! array_diff($value, $field['options'] ?? []) ? array_values(array_unique($value)) : $error(),
            };
        }

        return $clean;
    }

    /** Answers with their labels in the current language, ready to show: [{key, label, type, value, display}]. `value` keeps the option values. */
    public static function present(Sector $sector, ?array $values): array
    {
        $out = [];
        foreach (self::publicFields($sector) as $field) {
            if (! array_key_exists($field['key'], $values ?? [])) {
                continue;
            }
            $value = $values[$field['key']];
            $labels = (array) ($field['option_labels'] ?? []);
            $display = match ($field['type']) {
                'boolean' => $value ? __('Yes') : __('No'),
                'multiselect' => implode(app()->getLocale() === 'zh' ? '、' : ', ', array_map(fn ($v) => $labels[$v] ?? $v, (array) $value)),
                'select' => (string) ($labels[$value] ?? $value),
                'number' => trim($value.' '.($field['unit'] ?? '')),
                default => (string) $value,
            };
            $out[] = ['key' => $field['key'], 'label' => $field['label'], 'type' => $field['type'], 'value' => $value, 'display' => $display];
        }

        return $out;
    }

    /** Applies ?details[halal]=1&details[cuisine]=Nyonya style filters for the sector's filterable fields. */
    public static function filter(Builder $businesses, Sector $sector, array $filters): Builder
    {
        foreach ($sector->fields() as $field) {
            $value = $filters[$field['key']] ?? null;
            if (empty($field['filterable']) || $value === null || $value === '') {
                continue;
            }
            $path = 'details->'.$field['key'];
            match ($field['type']) {
                'boolean' => $businesses->where($path, filter_var($value, FILTER_VALIDATE_BOOLEAN)),
                'select' => $businesses->where($path, (string) $value),
                'multiselect' => $businesses->whereJsonContains($path, (string) $value),
                default => null,
            };
        }

        return $businesses;
    }
}
