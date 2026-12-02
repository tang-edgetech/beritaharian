"use client";

import { Input } from "@/components/ui/input";
import { TRANSLATION_LANGUAGES, useEnabledLanguages } from "@/lib/languages";
import type { SectorField, SectorFieldTranslation, TranslatedLocale } from "@cendol/api-client";
import { ChevronRight } from "lucide-react";

/** One language's text for a detail field as the form keeps it: empty means "use the English". */
export interface FieldTranslationDraft {
  label: string;
  unit: string;
  /** English option text → translated text */
  options: Record<string, string>;
}

export type FieldTranslationDrafts = Record<TranslatedLocale, FieldTranslationDraft>;

export function fieldTranslationsFrom(saved?: SectorField["translations"]): FieldTranslationDrafts {
  return Object.fromEntries(
    TRANSLATION_LANGUAGES.map(({ code }) => [code, { label: saved?.[code]?.label ?? "", unit: saved?.[code]?.unit ?? "", options: { ...(saved?.[code]?.options ?? {}) } }]),
  ) as FieldTranslationDrafts;
}

/** What to send for one field: only filled texts, and only for the choices it still has. */
export function fieldTranslationsPayload(drafts: FieldTranslationDrafts, options: string[], hasUnit: boolean): Partial<Record<TranslatedLocale, SectorFieldTranslation>> {
  return Object.fromEntries(
    TRANSLATION_LANGUAGES.map(({ code }) => {
      const d = drafts[code];
      const optionTexts = Object.fromEntries(options.map((o) => [o, (d.options[o] ?? "").trim()]).filter(([, text]) => text));
      return [code, { label: d.label.trim() || undefined, unit: hasUnit ? d.unit.trim() || undefined : undefined, options: Object.keys(optionTexts).length ? optionTexts : undefined }];
    }),
  );
}

/** How many texts are filled in, for the summary line. */
function filledCount(drafts: FieldTranslationDrafts, options: string[], hasUnit: boolean): number {
  return TRANSLATION_LANGUAGES.reduce((n, { code }) => {
    const d = drafts[code];
    return n + (d.label.trim() ? 1 : 0) + (hasUnit && d.unit.trim() ? 1 : 0) + options.filter((o) => (d.options[o] ?? "").trim()).length;
  }, 0);
}

interface SectorFieldTranslationsProps {
  /** prefix for element ids, e.g. "field-halal" */
  idPrefix: string;
  english: { label: string; unit: string };
  /** the field's choices (English), empty for yes/no, text and number */
  options: string[];
  hasUnit: boolean;
  value: FieldTranslationDrafts;
  onChange: (value: FieldTranslationDrafts) => void;
}

/** A collapsible "Translations" area under one detail field: its name, unit and choices in Bahasa Melayu and 中文. */
export function SectorFieldTranslations({ idPrefix, english, options, hasUnit, value, onChange }: SectorFieldTranslationsProps) {
  const languages = useEnabledLanguages();
  const count = filledCount(value, options, hasUnit);
  const set = (code: TranslatedLocale, changes: Partial<FieldTranslationDraft>) => onChange({ ...value, [code]: { ...value[code], ...changes } });

  return (
    <details className="sector-field-translations group rounded-lg border sm:col-span-3">
      <summary className="sector-field-translations-summary flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-sm font-medium [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-4 transition-transform group-open:rotate-90" aria-hidden />
        Translations
        <span className="text-xs font-normal text-muted-foreground">{count ? `${count} filled in` : "optional · readers see the English until you add them"}</span>
      </summary>
      <div className="sector-field-translations-body grid gap-4 border-t p-3 sm:grid-cols-2">
        {languages.map(({ code, title, htmlLang }) => (
          <fieldset key={code} className={`sector-field-translation sector-field-translation-${code} flex flex-col gap-2`}>
            <legend className="mb-1 text-sm font-semibold">{title}</legend>
            <div className="flex flex-col gap-1">
              <label htmlFor={`${idPrefix}-label-${code}`} className="text-xs text-muted-foreground">
                Name
              </label>
              <Input id={`${idPrefix}-label-${code}`} lang={htmlLang} maxLength={60} value={value[code].label} placeholder={english.label || undefined} onChange={(e) => set(code, { label: e.target.value })} />
            </div>
            {hasUnit ? (
              <div className="flex flex-col gap-1">
                <label htmlFor={`${idPrefix}-unit-${code}`} className="text-xs text-muted-foreground">
                  Unit
                </label>
                <Input id={`${idPrefix}-unit-${code}`} lang={htmlLang} maxLength={20} value={value[code].unit} placeholder={english.unit || undefined} onChange={(e) => set(code, { unit: e.target.value })} />
              </div>
            ) : null}
            {options.length ? (
              <div className="sector-field-translation-options flex flex-col gap-1.5">
                <span className="text-xs text-muted-foreground">Choices</span>
                {options.map((option, i) => (
                  <div key={option} className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)] items-center gap-2">
                    <label htmlFor={`${idPrefix}-option-${i}-${code}`} className="truncate text-sm" title={option}>
                      {option}
                    </label>
                    <Input
                      id={`${idPrefix}-option-${i}-${code}`}
                      lang={htmlLang}
                      maxLength={60}
                      value={value[code].options[option] ?? ""}
                      placeholder={option}
                      onChange={(e) => set(code, { options: { ...value[code].options, [option]: e.target.value } })}
                    />
                  </div>
                ))}
              </div>
            ) : null}
          </fieldset>
        ))}
      </div>
    </details>
  );
}
