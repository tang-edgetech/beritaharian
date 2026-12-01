/*
  Languages in the app. Every text is written in English first (the English sentence is the key);
  ms/ holds the Bahasa Melayu for each English sentence. Same approach as the website's src/i18n.
*/

export const LOCALES = ["en", "ms"] as const;
export type Lang = (typeof LOCALES)[number];
export const DEFAULT_LANG: Lang = "en";

/** Each language in its own words, for the language picker. */
export const LANGUAGE_NAMES: Record<Lang, string> = { en: "English", ms: "Bahasa Melayu" };

export function isLang(value: unknown): value is Lang {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/** Locale for dates and numbers (Intl). */
export function intlLocale(lang: Lang): string {
  return lang === "ms" ? "ms-MY" : "en-MY";
}

/** "/privacy" on the website in the reader's language: "/ms/privacy" for Bahasa Melayu. */
export function localePath(lang: Lang, path: string): string {
  if (!path.startsWith("/") || path.startsWith("//") || lang === DEFAULT_LANG) return path;
  return path === "/" ? `/${lang}` : `/${lang}${path}`;
}
