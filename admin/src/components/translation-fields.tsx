"use client";

import { FormField } from "@/components/form-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

/** Bahasa Melayu name and description as the form keeps them: empty text means "use the English". */
export interface MalayText {
  name: string;
  description: string;
}

/** The form values from what the admin endpoint returned (null = not translated). */
export function malayFrom(translations?: { ms?: { name?: string | null; description?: string | null } }): MalayText {
  return { name: translations?.ms?.name ?? "", description: translations?.ms?.description ?? "" };
}

/** What to send: blank fields remove the translation, so readers see the English. */
export function malayPayload(text: MalayText, fields: ("name" | "description")[] = ["name", "description"]) {
  return { ms: Object.fromEntries(fields.map((f) => [f, text[f].trim() || null])) };
}

interface TranslationFieldsProps {
  /** prefix for element ids, e.g. "category" */
  idPrefix: string;
  value: MalayText;
  onChange: (value: MalayText) => void;
  /** English, shown as placeholders so translators see what they are translating */
  english: { name?: string; description?: string };
  /** which fields this form has; places only translate their description */
  fields?: ("name" | "description")[];
  errors?: Record<string, string>;
  descriptionRows?: number;
  descriptionMax?: number;
  className?: string;
  disabled?: boolean;
}

/**
 * The optional "Bahasa Melayu" part of an admin form. English stays the source text;
 * anything left blank here is shown to Bahasa Melayu readers in English.
 */
export function TranslationFields({
  idPrefix,
  value,
  onChange,
  english,
  fields = ["name", "description"],
  errors = {},
  descriptionRows = 2,
  descriptionMax,
  className,
  disabled,
}: TranslationFieldsProps) {
  return (
    <fieldset className={["translation-fields panel-card flex flex-col gap-5", className].filter(Boolean).join(" ")} disabled={disabled}>
      <legend className="sr-only">Bahasa Melayu</legend>
      <div>
        <h2 className="panel-card-title">Bahasa Melayu (optional)</h2>
        <p className="panel-card-description">For readers who use the site in Bahasa Melayu. Leave a field blank and they see the English.</p>
      </div>
      {fields.includes("name") ? (
        <FormField id={`${idPrefix}-name-ms`} label="Name in Bahasa Melayu" error={errors["translations.ms.name"]}>
          <Input
            id={`${idPrefix}-name-ms`}
            lang="ms"
            value={value.name}
            placeholder={english.name || undefined}
            onChange={(e) => onChange({ ...value, name: e.target.value })}
            aria-invalid={Boolean(errors["translations.ms.name"])}
          />
        </FormField>
      ) : null}
      {fields.includes("description") ? (
        <FormField
          id={`${idPrefix}-description-ms`}
          label="Description in Bahasa Melayu"
          error={errors["translations.ms.description"]}
          hint={descriptionMax ? `${value.description.length}/${descriptionMax}` : undefined}
        >
          <Textarea
            id={`${idPrefix}-description-ms`}
            lang="ms"
            rows={descriptionRows}
            maxLength={descriptionMax}
            value={value.description}
            placeholder={english.description || undefined}
            onChange={(e) => onChange({ ...value, description: e.target.value })}
            aria-invalid={Boolean(errors["translations.ms.description"])}
          />
        </FormField>
      ) : null}
    </fieldset>
  );
}
