/*
  Languages on the public site. English pages live at the plain address (/news/...),
  Bahasa Melayu at /ms/... (src/proxy.ts maps them onto app/[lang]).
  Every text is written in English first; ms/ holds the Bahasa Melayu for each English sentence.
*/

export const LOCALES = ["en", "ms", "zh"] as const;
export type Lang = (typeof LOCALES)[number];
export const DEFAULT_LANG: Lang = "en";

export const LANGUAGE_NAMES: Record<Lang, string> = { en: "English", ms: "Bahasa Melayu", zh: "中文" };

/** Short label on the language button. */
export const LANGUAGE_SHORT: Record<Lang, string> = { en: "EN", ms: "BM", zh: "中文" };

/** <html lang> and hreflang code. */
export const HTML_LANG: Record<Lang, string> = { en: "en", ms: "ms", zh: "zh-Hans" };

export function isLang(value: unknown): value is Lang {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/** The language in a route's params, or English for anything unexpected. */
export function toLang(value: unknown): Lang {
  return isLang(value) ? value : DEFAULT_LANG;
}

/** "/news/food" in the reader's language: unchanged for English, "/ms/news/food" for Bahasa Melayu. Leaves full URLs and #anchors alone. */
export function localePath(lang: Lang, path: string): string {
  if (!path.startsWith("/") || path.startsWith("//")) return path;
  const { path: bare } = splitLocale(path);
  if (lang === DEFAULT_LANG) return bare;
  return bare === "/" ? `/${lang}` : `/${lang}${bare}`;
}

/** Splits "/ms/news" into { lang: "ms", path: "/news" } (and "/zh/..." likewise). Paths without a language are English. */
export function splitLocale(path: string): { lang: Lang; path: string } {
  const match = /^\/(en|ms|zh)(?=\/|$|\?|#)/.exec(path);
  if (!match) return { lang: DEFAULT_LANG, path };
  const rest = path.slice(match[0].length);
  return { lang: match[1] as Lang, path: rest === "" || rest.startsWith("?") || rest.startsWith("#") ? `/${rest}` : rest };
}

/** Locale for dates and numbers (Intl). */
export function intlLocale(lang: Lang): string {
  return { en: "en-MY", ms: "ms-MY", zh: "zh-Hans-MY" }[lang];
}

/**
 * Canonical and hreflang links for a page's metadata: alternates: alternatesFor(lang, "/news/food").
 * Pass the English path (no /ms). For a story only in English, pass onlyEnglish so the /ms copy points search engines to the English one.
 */
export function alternatesFor(lang: Lang, path: string, options: { onlyEnglish?: boolean } = {}) {
  const english = localePath(DEFAULT_LANG, path);
  if (options.onlyEnglish) return { canonical: english };
  return {
    canonical: localePath(lang, path),
    languages: { en: english, ms: localePath("ms", path), "zh-Hans": localePath("zh", path), "x-default": english },
  };
}

/** The switched-on languages from the public settings, in menu order, always with English. */
export function enabledFrom(value: unknown): Lang[] {
  if (!Array.isArray(value)) return [...LOCALES];
  return LOCALES.filter((lang) => lang === DEFAULT_LANG || value.includes(lang));
}
