"use client";

import { FormField } from "@/components/form-field";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { translationLanguage } from "@/lib/languages";
import { notify } from "@/lib/notify";
import { ApiError, type AdminArticle, type ArticleTranslationInput, type RichTextNode, type TranslatedLocale } from "@cendol/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { RichTextEditor } from "./rich-text-editor";

interface TranslationValues {
  title: string;
  excerpt: string;
  body: RichTextNode | null;
  change_note: string;
  is_correction: boolean;
}

function initialValues(article: AdminArticle, code: TranslatedLocale): TranslationValues {
  const t = article.translations?.[code];
  return { title: t?.title ?? "", excerpt: t?.excerpt ?? "", body: t?.body ?? null, change_note: "", is_correction: false };
}

/** Plain text of the editor content, to tell an empty story from a written one. */
function textOf(node: RichTextNode | null | undefined): string {
  if (!node) return "";
  return (node.text ?? "") + (node.content ?? []).map(textOf).join(" ");
}

const fingerprint = (v: TranslationValues) => JSON.stringify({ title: v.title, excerpt: v.excerpt, body: textOf(v.body) ? v.body : null });

interface ArticleTranslationFormProps {
  article: AdminArticle;
  /** which translation this tab edits */
  language: TranslatedLocale;
  onDirtyChange?: (dirty: boolean) => void;
}

/**
 * The Bahasa Melayu or Chinese version of a story. Saved on its own: the English and the other language are left as they are.
 * Readers who use the site in that language get it once it has a headline and a story.
 */
export function ArticleTranslationForm({ article, language, onDirtyChange }: ArticleTranslationFormProps) {
  const queryClient = useQueryClient();
  const { name, title: heading, htmlLang } = translationLanguage(language);
  const readOnly = !article.actions?.includes("edit");
  const live = article.is_live;

  const [values, setValues] = useState<TranslationValues>(() => initialValues(article, language));
  const [saved, setSaved] = useState(() => fingerprint(initialValues(article, language)));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof TranslationValues>(key: K, value: TranslationValues[K]) => setValues((v) => ({ ...v, [key]: value }));

  const dirty = useMemo(() => fingerprint(values) !== saved, [values, saved]);
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const hasBody = Boolean(textOf(values.body).trim());
  const complete = Boolean(values.title.trim()) && hasBody;
  const empty = !values.title.trim() && !values.excerpt.trim() && !hasBody;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (hasBody && !values.title.trim()) next[`translations.${language}.title`] = `Please write the ${name} headline.`;
    if (live && !values.change_note.trim()) next.change_note = "Say what you changed. Readers may see this if it is a correction.";
    setErrors(next);
    if (Object.keys(next).length) {
      notify.error(new Error("form"), "Some fields need attention.");
      return;
    }

    setBusy(true);
    const payload: ArticleTranslationInput = {
      translations: { [language]: { title: values.title.trim() || null, excerpt: values.excerpt.trim() || null, body: hasBody ? values.body : null } },
      change_note: values.change_note || null,
      is_correction: values.is_correction,
    };
    try {
      const result = await api.put<{ message: string; data: AdminArticle }>(`admin/news/articles/${article.id}`, payload);
      notify.success(empty ? `The ${name} version was removed. Readers see the English.` : result.message);
      queryClient.setQueryData(["article", result.data.id], result.data);
      await queryClient.invalidateQueries({ queryKey: ["listing"] });
      await queryClient.invalidateQueries({ queryKey: ["article-revisions", result.data.id] });
      const fresh = initialValues(result.data, language);
      setValues(fresh);
      setSaved(fingerprint(fresh));
    } catch (error) {
      if (error instanceof ApiError) setErrors(Object.fromEntries(Object.entries(error.errors).map(([k, m]) => [k, m[0]])));
      notify.error(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form id={`article-translation-form-${language}`} className={`article-translation-form article-translation-form-${language} flex flex-col gap-6`} onSubmit={submit} noValidate>
      <fieldset className="article-translation-story panel-card flex flex-col gap-5" disabled={readOnly}>
        <legend className="sr-only">{name} version</legend>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="panel-card-title">{heading} version</h2>
            <p className="panel-card-description">
              Readers who use the site in {name} see this once it has a headline and a story. Until then they see the English.
            </p>
          </div>
          {complete ? <StatusBadge tone="good">Ready for readers</StatusBadge> : empty ? <StatusBadge tone="neutral">Not translated</StatusBadge> : <StatusBadge tone="warning">Not finished</StatusBadge>}
        </div>
        <FormField id={`article-title-${language}`} label="Headline" error={errors[`translations.${language}.title`]}>
          <Input
            id={`article-title-${language}`}
            lang={htmlLang}
            value={values.title}
            maxLength={190}
            onChange={(e) => set("title", e.target.value)}
            className="h-11 font-heading text-lg font-bold"
            placeholder={article.title || undefined}
            aria-invalid={Boolean(errors[`translations.${language}.title`])}
          />
        </FormField>
        <FormField
          id={`article-excerpt-${language}`}
          label="Summary"
          error={errors[`translations.${language}.excerpt`]}
          hint={`Shown on cards and when the link is shared. ${values.excerpt.length}/300`}
        >
          <Textarea
            id={`article-excerpt-${language}`}
            lang={htmlLang}
            rows={2}
            maxLength={300}
            value={values.excerpt}
            placeholder={article.excerpt || undefined}
            onChange={(e) => set("excerpt", e.target.value)}
          />
        </FormField>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`article-body-${language}`}>Story</Label>
          <RichTextEditor
            id={`article-body-${language}`}
            value={values.body}
            onChange={(doc) => set("body", doc)}
            lang={htmlLang}
            placeholder={`Write the story in ${name}…`}
            disabled={readOnly}
          />
          <p className="field-hint">Translate the English story. Facts, numbers and names must match it. Sources and the cover photo are shared with the English.</p>
        </div>
      </fieldset>

      {live && !readOnly ? (
        <fieldset className="article-form-live-change panel-card flex flex-col gap-4 border-marigold-300 dark:border-marigold-800">
          <legend className="sr-only">Changing a live story</legend>
          <h2 className="panel-card-title">This story is live</h2>
          <FormField id={`article-${language}-change-note`} label="What did you change?" error={errors.change_note}>
            <Input
              id={`article-${language}-change-note`}
              value={values.change_note}
              onChange={(e) => set("change_note", e.target.value)}
              placeholder={`e.g. Added the ${name} version.`}
            />
          </FormField>
          <div className="flex items-start gap-3">
            <Checkbox id={`article-${language}-correction`} checked={values.is_correction} onCheckedChange={(v) => set("is_correction", Boolean(v))} />
            <Label htmlFor={`article-${language}-correction`} className="flex flex-col items-start gap-0.5 font-normal">
              <span className="font-medium">This corrects a fact</span>
              <span className="text-xs text-muted-foreground">Your note is shown under the story and it gets a “Corrected” label. Leave unticked for typos.</span>
            </Label>
          </div>
        </fieldset>
      ) : null}

      {!readOnly ? (
        <div className="article-form-actions sticky bottom-0 z-10 -mx-1 flex items-center justify-end gap-3 border-t bg-background/95 px-1 py-3 backdrop-blur">
          <span className="text-sm text-muted-foreground" aria-live="polite">
            {dirty ? "Unsaved changes" : "All changes saved"}
          </span>
          <Button type="submit" disabled={busy || (!dirty && !values.change_note)}>
            {busy ? <Loader2 className="animate-spin" /> : <Save />}
            {live ? "Save changes" : `Save ${name} version`}
          </Button>
        </div>
      ) : null}
    </form>
  );
}
