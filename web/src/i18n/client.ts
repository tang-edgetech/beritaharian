"use client";

import { createContext, createElement, useContext, useMemo, type ReactNode } from "react";
import { DEFAULT_LANG, LOCALES, type Lang } from "./config";
import { getT, type Translate } from "./translate";
import { titleCase } from "@/lib/title-case";

/*
  The page language for client components, handed down from app/[lang]/layout.tsx.
  (Reading it from the address with useParams would make every page with other dynamic
  segments wait for the request, so the layout passes it instead.)
*/
const LangContext = createContext<Lang>(DEFAULT_LANG);
const EnabledContext = createContext<readonly Lang[]>(LOCALES);

export function LangProvider({ lang, enabled = LOCALES, children }: { lang: Lang; enabled?: readonly Lang[]; children: ReactNode }) {
  return createElement(EnabledContext.Provider, { value: enabled }, createElement(LangContext.Provider, { value: lang }, children));
}

/** Languages readers can switch to (Admin › Settings › General). */
export function useEnabledLangs(): readonly Lang[] {
  return useContext(EnabledContext);
}

/** The reader's language in a client component. */
export function useLang(): Lang {
  return useContext(LangContext);
}

/** t() for client components: const t = useT(); t("Sign in"). */
export function useT(): Translate {
  const lang = useLang();
  return useMemo(() => getT(lang), [lang]);
}

/** Title Case for labels and headings, after translating: const tc = useTitleCase(); tc(t("Sign in")) → "Sign In". */
export function useTitleCase(): (text: string) => string {
  const lang = useLang();
  return useMemo(() => (text: string) => titleCase(text, lang), [lang]);
}
