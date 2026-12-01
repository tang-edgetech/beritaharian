"use client";

import { FormField } from "@/components/form-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

interface AlertMalayFieldsProps {
  idPrefix: string;
  title: string;
  summary: string;
  onTitle: (value: string) => void;
  onSummary: (value: string) => void;
  errors?: Record<string, string>;
}

/**
 * Optional Bahasa Melayu title and summary of a public alert. Readers using the site in
 * Bahasa Melayu see them once both are written; otherwise they see the English.
 */
export function AlertMalayFields({ idPrefix, title, summary, onTitle, onSummary, errors = {} }: AlertMalayFieldsProps) {
  const half = Boolean(title.trim()) !== Boolean(summary.trim());
  return (
    <fieldset className="alert-malay-fields flex flex-col gap-4 rounded-lg border p-3">
      <legend className="px-1 text-sm font-medium">Bahasa Melayu (optional)</legend>
      <p className="field-hint -mt-1">
        {half ? "Write both the title and the summary. Until then, Bahasa Melayu readers see the English." : "Readers who use the site in Bahasa Melayu see this once both are written."}
      </p>
      <FormField id={`${idPrefix}-title-ms`} label="Title in Bahasa Melayu" error={errors["translations.ms.public_title"]}>
        <Input id={`${idPrefix}-title-ms`} lang="ms" value={title} maxLength={150} onChange={(e) => onTitle(e.target.value)} />
      </FormField>
      <FormField id={`${idPrefix}-summary-ms`} label="What people should know, in Bahasa Melayu" error={errors["translations.ms.public_summary"]}>
        <Textarea id={`${idPrefix}-summary-ms`} lang="ms" rows={4} value={summary} maxLength={3000} onChange={(e) => onSummary(e.target.value)} />
      </FormField>
    </fieldset>
  );
}
