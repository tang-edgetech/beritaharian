"use client";

import { HTML_LANG, LANGUAGE_NAMES, LANGUAGE_SHORT, localePath, type Lang } from "@/i18n/config";
import { useEnabledLangs, useLang, useT } from "@/i18n/client";
import { usePathname } from "@/i18n/navigation";
import { readerApi, session } from "@/lib/auth";
import { Check, ChevronDown, Languages } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

/** Remembers the choice for plain links (read by src/proxy.ts) and, when signed in, for the reader's emails and app. */
function rememberLanguage(choice: Lang) {
  document.cookie = `lang=${choice}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
  if (session.token()) void readerApi.put("account/language", { locale: choice }).catch(() => undefined);
}

/** The same page in another language: a full page load, so the whole page (and its cached data) switches together. */
function useLanguageHref() {
  const path = usePathname();
  const query = useSearchParams()?.toString();
  return (choice: Lang) => `${localePath(choice, path)}${query ? `?${query}` : ""}`;
}

/**
 * Language choice in the header: one dropdown on every screen, written in each language's own script so readers spot theirs
 * (EN · BM · 中文). Only languages switched on in Admin › Settings › General are listed; with just one, the menu is hidden.
 */
export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const enabled = useEnabledLangs();
  if (enabled.length < 2) return null;
  return (
    <div className={`language-switcher shrink-0 ${className}`}>
      <LanguageMenu languages={enabled} />
    </div>
  );
}

function LanguageMenu({ languages }: { languages: readonly Lang[] }) {
  const lang = useLang();
  const t = useT();
  const hrefFor = useLanguageHref();
  const menu = useRef<HTMLDetailsElement>(null);

  // close the menu on a click elsewhere or Escape
  useEffect(() => {
    const close = (event: Event) => {
      const details = menu.current;
      if (!details?.open) return;
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !details.contains(event.target as Node)) details.open = false;
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  return (
    <details ref={menu} className="language-menu group relative">
      <summary
        title={t("Language")}
        aria-label={`${t("Language")}: ${LANGUAGE_NAMES[lang]}`}
        className="language-menu-button inline-flex h-10 cursor-pointer list-none items-center gap-1.5 rounded-full border border-santan-300 px-3 text-xs font-bold text-gula-900 hover:bg-santan-100 dark:border-santan-700 dark:text-coconut dark:hover:bg-santan-800 [&::-webkit-details-marker]:hidden"
      >
        <Languages className="size-4 text-santan-500" aria-hidden />
        {LANGUAGE_SHORT[lang]}
        <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <ul className="language-menu-list absolute right-0 z-50 mt-2 flex w-48 flex-col rounded-card border border-santan-200 bg-white p-1 shadow-lg dark:border-santan-700 dark:bg-santan-900">
        {languages.map((choice) => (
          <li key={choice}>
            <a
              href={hrefFor(choice)}
              hrefLang={HTML_LANG[choice]}
              lang={HTML_LANG[choice]}
              aria-current={choice === lang ? "true" : undefined}
              onClick={() => rememberLanguage(choice)}
              className={`language-menu-option flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-santan-100 dark:hover:bg-santan-800 ${
                choice === lang ? "is-current text-pandan-700 dark:text-pandan-300" : "text-gula-900 dark:text-coconut"
              }`}
            >
              <span className="flex items-center gap-2">
                <span className="language-menu-code w-8 text-xs text-santan-500">{LANGUAGE_SHORT[choice]}</span>
                {LANGUAGE_NAMES[choice]}
              </span>
              {choice === lang ? <Check className="size-4" aria-hidden /> : null}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
