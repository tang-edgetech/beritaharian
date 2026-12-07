"use client";

import { FormField } from "@/components/form-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { TRANSLATION_LANGUAGES, useEnabledLanguages, type TranslationLanguage } from "@/lib/languages";
import type { TranslatedLocale } from "@cendol/api-client";

type Field = "name" | "description";

/** A translated name and description as the form keeps them: empty text means "use the English". */
export interface TranslatedText {
  name: string;
  description: string;
}

/** One TranslatedText per language (Bahasa Melayu, Chinese). */
export type TranslatedTexts = Record<TranslatedLocale, TranslatedText>;

/** The form values from what the admin endpoint returned (null = not translated). */
export function translationsFrom(translations?: Partial<Record<TranslatedLocale, Partial<Record<Field, string | null>>>>): TranslatedTexts {
  return Object.fromEntries(
    TRANSLATION_LANGUAGES.map(({ code }) => [code, { name: translations?.[code]?.name ?? "", description: translations?.[code]?.description ?? "" }]),
  ) as TranslatedTexts;
}

/** What to send: blank fields remove the translation, so readers see the English. */
export function translationsPayload(texts: TranslatedTexts, fields: Field[] = ["name", "description"]) {
  return Object.fromEntries(
    TRANSLATION_LANGUAGES.map(({ code }) => [code, Object.fromEntries(fields.map((f) => [f, texts[code][f].trim() || null]))]),
  ) as Record<TranslatedLocale, Partial<Record<Field, string | null>>>;
}

interface TranslationFieldsProps {
  /** prefix for element ids, e.g. "category" */
  idPrefix: string;
  value: TranslatedTexts;
  onChange: (value: TranslatedTexts) => void;
  /** English, shown as placeholders so translators see what they are translating */
  english: { name?: string; description?: string };
  /** which fields this form has; places only translate their description */
  fields?: Field[];
  errors?: Record<string, string>;
  descriptionRows?: number;
  descriptionMax?: number;
  className?: string;
  disabled?: boolean;
}

interface LanguageCardProps extends Omit<TranslationFieldsProps, "value" | "onChange" | "fields" | "errors"> {
  language: TranslationLanguage;
  value: TranslatedText;
  onChange: (value: TranslatedText) => void;
  fields: Field[];
  errors: Record<string, string>;
}

function LanguageCard({ language, idPrefix, value, onChange, english, fields, errors, descriptionRows, descriptionMax, className, disabled }: LanguageCardProps) {
  const { code, name, title, htmlLang } = language;
  return (
    <fieldset
      className={[`translation-fields translation-fields-${code} panel-card flex flex-col gap-5`, className].filter(Boolean).join(" ")}
      disabled={disabled}
    >
      <legend className="sr-only">{name}</legend>
      <div>
        <h2 className="panel-card-title">{title} (Optional)</h2>
        <p className="panel-card-description">For readers who use the site in {name}. Leave a field blank and they see the English.</p>
      </div>
      {fields.includes("name") ? (
        <FormField id={`${idPrefix}-name-${code}`} label={`Name in ${name}`} error={errors[`translations.${code}.name`]}>
          <Input
            id={`${idPrefix}-name-${code}`}
            lang={htmlLang}
            value={value.name}
            placeholder={english.name || undefined}
            onChange={(e) => onChange({ ...value, name: e.target.value })}
            aria-invalid={Boolean(errors[`translations.${code}.name`])}
          />
        </FormField>
      ) : null}
      {fields.includes("description") ? (
        <FormField
          id={`${idPrefix}-description-${code}`}
          label={`Description in ${name}`}
          error={errors[`translations.${code}.description`]}
          hint={descriptionMax ? `${value.description.length}/${descriptionMax}` : undefined}
        >
          <Textarea
            id={`${idPrefix}-description-${code}`}
            lang={htmlLang}
            rows={descriptionRows}
            maxLength={descriptionMax}
            value={value.description}
            placeholder={english.description || undefined}
            onChange={(e) => onChange({ ...value, description: e.target.value })}
            aria-invalid={Boolean(errors[`translations.${code}.description`])}
          />
        </FormField>
      ) : null}
    </fieldset>
  );
}

/**
 * The optional "Bahasa Melayu" and "中文 Chinese" parts of an admin form, one card each.
 * English stays the source text; anything left blank is shown to those readers in English.
 */
export function TranslationFields({ value, onChange, fields = ["name", "description"], errors = {}, descriptionRows = 2, ...rest }: TranslationFieldsProps) {
  const languages = useEnabledLanguages();
  return (
    <>
      {languages.map((language) => (
        <LanguageCard
          key={language.code}
          {...rest}
          language={language}
          fields={fields}
          errors={errors}
          descriptionRows={descriptionRows}
          value={value[language.code]}
          onChange={(text) => onChange({ ...value, [language.code]: text })}
        />
      ))}
    </>
  );
}
