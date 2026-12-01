"use client";

import { createContext, createElement, useContext, useMemo, type ReactNode } from "react";
import { DEFAULT_LANG, type Lang } from "./config";
import { getT, type Translate } from "./translate";

/*
  The page language for client components, handed down from app/[lang]/layout.tsx.
  (Reading it from the address with useParams would make every page with other dynamic
  segments wait for the request, so the layout passes it instead.)
*/
const LangContext = createContext<Lang>(DEFAULT_LANG);

export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return createElement(LangContext.Provider, { value: lang }, children);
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
