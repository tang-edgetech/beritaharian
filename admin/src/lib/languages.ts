import { api } from "@/lib/api";
import type { PublicSettings, TranslatedLocale } from "@cendol/api-client";
import { useQuery } from "@tanstack/react-query";

/** A language staff can translate content into. English is the source and is edited on its own. */
export interface TranslationLanguage {
  code: TranslatedLocale;
  /** name in the (English) admin, e.g. "Bahasa Melayu", "Chinese" */
  name: string;
  /** heading for cards and tabs, e.g. "中文 Chinese" */
  title: string;
  /** short badge text, e.g. "BM", "中文" */
  short: string;
  /** value for the HTML lang attribute of inputs in this language */
  htmlLang: string;
  /** the story tab's address, e.g. /news/{id}/chinese */
  tab: string;
  /** label of the story tab */
  tabLabel: string;
}

export const TRANSLATION_LANGUAGES: TranslationLanguage[] = [
  { code: "ms", name: "Bahasa Melayu", title: "Bahasa Melayu", short: "BM", htmlLang: "ms", tab: "bahasa-melayu", tabLabel: "Bahasa Melayu" },
  { code: "zh", name: "Chinese", title: "中文 Chinese", short: "中文", htmlLang: "zh-Hans", tab: "chinese", tabLabel: "中文 (Chinese)" },
];

export function translationLanguage(code: TranslatedLocale): TranslationLanguage {
  return TRANSLATION_LANGUAGES.find((l) => l.code === code) ?? TRANSLATION_LANGUAGES[0];
}

/** Short labels for every language, English included, e.g. for the audit log. */
export const LANGUAGE_SHORT: Record<string, string> = {
  en: "EN",
  ...Object.fromEntries(TRANSLATION_LANGUAGES.map((l) => [l.code, l.short])),
};

/**
 * Languages switched on in Settings › General (English is always on). Until the setting loads, all are shown.
 * Turning a language off hides its boxes and tabs here and on the public site; saved translations are kept.
 */
export function useEnabledLanguages(): TranslationLanguage[] {
  const settings = useQuery({
    queryKey: ["public-settings"],
    queryFn: () => api.get<{ data: PublicSettings }>("settings/public").then((r) => r.data),
    staleTime: 5 * 60_000,
  });
  const enabled = settings.data?.general?.enabled_locales;
  return Array.isArray(enabled) ? TRANSLATION_LANGUAGES.filter((l) => enabled.includes(l.code)) : TRANSLATION_LANGUAGES;
}
