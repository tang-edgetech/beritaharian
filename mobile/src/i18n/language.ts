import { getLocales } from "expo-localization";
import { useMemo, useSyncExternalStore } from "react";
import { getItem, setItem } from "@/lib/storage";
import { DEFAULT_LANG, intlLocale, isLang, type Lang } from "./config";
import { getT, translate, type Translate, type Vars } from "./translate";

/*
  Which language the app shows. By default it follows the phone (Bahasa Melayu when the phone is set to Malay,
  Simplified Chinese when it is set to any Chinese, Traditional included, otherwise English); the reader can pick one
  in Account → Language / Bahasa / 语言. The choice is kept on the phone.
  Screens read it with useT() / useLang() and re-render straight away when it changes.
*/

export type LanguageChoice = "system" | Lang;

const CHOICE_KEY = "cendol.language";

export interface LanguageState {
  /** false until the saved choice has been read at start-up */
  ready: boolean;
  choice: LanguageChoice;
  /** the language actually shown */
  lang: Lang;
}

/**
 * The phone's first language when the app has it (Malay or Chinese), otherwise English. languageCode carries no script
 * or region, so Traditional Chinese (zh-Hant, zh-TW, zh-HK) also comes as "zh" and gets Simplified Chinese for now.
 */
const fromPhone = (languageCode: string | null | undefined): Lang => {
  const code = languageCode?.toLowerCase();
  return code === "ms" || code === "zh" ? code : DEFAULT_LANG;
};

function readPhone(): Lang {
  try {
    return fromPhone(getLocales()[0]?.languageCode);
  } catch {
    return DEFAULT_LANG;
  }
}

let phone: Lang = readPhone();
let state: LanguageState = { ready: false, choice: "system", lang: phone };
const listeners = new Set<() => void>();

function update(next: Partial<LanguageState>) {
  const merged = { ...state, ...next };
  merged.lang = merged.choice === "system" ? phone : merged.choice;
  if (merged.ready === state.ready && merged.choice === state.choice && merged.lang === state.lang) return;
  state = merged;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const language = {
  get: () => state,
  subscribe,

  async load() {
    const saved = await getItem(CHOICE_KEY);
    update({ ready: true, choice: saved === "system" || isLang(saved) ? saved : "system" });
  },

  /** The phone's language changed while the app was open (the root layout watches it with useLocales()). */
  phoneChanged(languageCode: string | null | undefined) {
    phone = fromPhone(languageCode);
    update({});
  },

  choose(choice: LanguageChoice) {
    update({ choice });
    void setItem(CHOICE_KEY, choice === "system" ? null : choice);
  },
};

/** The language shown now, for code outside React (API calls, links, dialogs). */
export const currentLang = (): Lang => state.lang;

/** Translates with the language shown now. In components use useT() instead, so the screen re-renders on a switch. */
export const t: Translate = (english: string, vars?: Vars) => translate(state.lang, english, vars);

export function useLanguage(): LanguageState {
  return useSyncExternalStore(subscribe, language.get, language.get);
}

export function useLang(): Lang {
  return useLanguage().lang;
}

/** t() for components: const t = useT(); t("Sign in"). */
export function useT(): Translate {
  const lang = useLang();
  return useMemo(() => getT(lang), [lang]);
}

/** Locale for Intl dates and numbers in the language shown now. */
export const currentIntlLocale = () => intlLocale(state.lang);
