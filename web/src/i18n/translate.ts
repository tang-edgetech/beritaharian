import { DEFAULT_LANG, type Lang } from "./config";
import { ms } from "./ms";
import { zh } from "./zh";

/*
  Gettext-style translation: the English sentence is the key.
    t("Sign in")                       → "Log masuk" in Bahasa Melayu
    t("Hi, {name}", { name: "Aisyah" }) → "Hai, Aisyah"
  A sentence missing from the dictionary shows in English, so nothing ever breaks;
  `npm run i18n:check -w web` lists the ones still to translate.
*/

export type Vars = Record<string, string | number>;
export type Translate = (english: string, vars?: Vars) => string;

const dictionaries: Record<Lang, Record<string, string>> = { en: {}, ms, zh };

function fill(text: string, vars?: Vars): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (whole, key: string) => (key in vars ? String(vars[key]) : whole));
}

export function translate(lang: Lang, english: string, vars?: Vars): string {
  const text = lang === DEFAULT_LANG ? english : (dictionaries[lang][english] ?? english);
  return fill(text, vars);
}

/** A t() bound to one language, for server components: const t = getT(lang). */
export function getT(lang: Lang): Translate {
  return (english, vars) => translate(lang, english, vars);
}

/** Picks the singular or plural sentence, then translates it: plural(t, n, "{count} review", "{count} reviews"). */
export function plural(t: Translate, count: number, one: string, many: string): string {
  return t(count === 1 ? one : many, { count });
}

/**
 * Marks English text kept in a constant (tab labels, sort options) so the checker finds it.
 * Translate it where it's shown: const TABS = [{ label: msg("Places") }]; … {t(tab.label)}
 */
export const msg = (english: string): string => english;
