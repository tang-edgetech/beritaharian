"use client";

import { FormField } from "@/components/form-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { TRANSLATION_LANGUAGES, useEnabledLanguages } from "@/lib/languages";
import type { AdminTranslations, TranslatedLocale, TranslationsInput } from "@cendol/api-client";

/** A translated alert as the form keeps it: empty text means "use the English". */
export type AlertTexts = Record<TranslatedLocale, { title: string; summary: string }>;

export function alertTextsFrom(translations?: AdminTranslations<"public_title" | "public_summary">): AlertTexts {
  return Object.fromEntries(
    TRANSLATION_LANGUAGES.map(({ code }) => [code, { title: translations?.[code]?.public_title ?? "", summary: translations?.[code]?.public_summary ?? "" }]),
  ) as AlertTexts;
}

/** What to send: blank fields remove the translation, so readers see the English. */
export function alertTextsPayload(texts: AlertTexts): TranslationsInput<"public_title" | "public_summary"> {
  return Object.fromEntries(
    TRANSLATION_LANGUAGES.map(({ code }) => [code, { public_title: texts[code].title.trim() || null, public_summary: texts[code].summary.trim() || null }]),
  );
}

interface AlertTranslationFieldsProps {
  idPrefix: string;
  value: AlertTexts;
  onChange: (value: AlertTexts) => void;
  errors?: Record<string, string>;
}

/**
 * Optional Bahasa Melayu and Chinese title and summary of a public alert. Readers using the site in
 * one of those languages see it once both are written in it; otherwise they see the English.
 */
export function AlertTranslationFields({ idPrefix, value, onChange, errors = {} }: AlertTranslationFieldsProps) {
  const languages = useEnabledLanguages();
  return (
    <>
      {languages.map(({ code, name, title: heading, htmlLang }) => {
        const { title, summary } = value[code];
        const set = (changes: Partial<AlertTexts[TranslatedLocale]>) => onChange({ ...value, [code]: { ...value[code], ...changes } });
        const half = Boolean(title.trim()) !== Boolean(summary.trim());
        return (
          <fieldset key={code} className={`alert-translation-fields alert-translation-fields-${code} flex flex-col gap-4 rounded-lg border p-3`}>
            <legend className="px-1 text-sm font-medium">{heading} (Optional)</legend>
            <p className="field-hint -mt-1">
              {half ? `Write both the title and the summary. Until then, ${name} readers see the English.` : `Readers who use the site in ${name} see this once both are written.`}
            </p>
            <FormField id={`${idPrefix}-title-${code}`} label={`Title in ${name}`} error={errors[`translations.${code}.public_title`]}>
              <Input id={`${idPrefix}-title-${code}`} lang={htmlLang} value={title} maxLength={150} onChange={(e) => set({ title: e.target.value })} />
            </FormField>
            <FormField id={`${idPrefix}-summary-${code}`} label={`What People Should Know, in ${name}`} error={errors[`translations.${code}.public_summary`]}>
              <Textarea id={`${idPrefix}-summary-${code}`} lang={htmlLang} rows={4} value={summary} maxLength={3000} onChange={(e) => set({ summary: e.target.value })} />
            </FormField>
          </fieldset>
        );
      })}
    </>
  );
}
