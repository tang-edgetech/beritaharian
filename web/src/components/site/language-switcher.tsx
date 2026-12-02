"use client";

import { HTML_LANG, LANGUAGE_NAMES, LANGUAGE_SHORT, LOCALES, localePath, type Lang } from "@/i18n/config";
import { useLang, useT } from "@/i18n/client";
import { usePathname } from "@/i18n/navigation";
import { readerApi, session } from "@/lib/auth";
import { Check, ChevronDown } from "lucide-react";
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
 * Language choice in the header, written in each language's own script so readers spot theirs: EN · BM · 中文.
 * Wider screens show all three side by side (one click to switch); phones get a compact menu to save header room.
 */
export function LanguageSwitcher({ className = "" }: { className?: string }) {
  return (
    <div className={`language-switcher shrink-0 ${className}`}>
      <LanguageSegments />
      <LanguageMenu />
    </div>
  );
}

function LanguageSegments() {
  const lang = useLang();
  const t = useT();
  const hrefFor = useLanguageHref();
  return (
    <nav aria-label={t("Language")} className="language-segments hidden h-10 items-center rounded-full border border-santan-300 p-1 md:inline-flex dark:border-santan-700">
      {LOCALES.map((choice) => {
        const current = choice === lang;
        return (
          <a
            key={choice}
            href={hrefFor(choice)}
            hrefLang={HTML_LANG[choice]}
            lang={HTML_LANG[choice]}
            title={LANGUAGE_NAMES[choice]}
            aria-label={LANGUAGE_NAMES[choice]}
            aria-current={current ? "true" : undefined}
            onClick={() => rememberLanguage(choice)}
            className={`language-segment inline-flex h-8 min-w-10 items-center justify-center rounded-full px-2.5 text-xs font-bold transition-colors ${
              current
                ? "is-current bg-gula-900 text-coconut dark:bg-marigold-400 dark:text-gula-900"
                : "text-santan-600 hover:bg-santan-100 hover:text-gula-900 dark:text-santan-300 dark:hover:bg-santan-800 dark:hover:text-coconut"
            }`}
          >
            {LANGUAGE_SHORT[choice]}
          </a>
        );
      })}
    </nav>
  );
}

function LanguageMenu() {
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
    <details ref={menu} className="language-menu relative md:hidden">
      <summary
        title={t("Language")}
        aria-label={`${t("Language")}: ${LANGUAGE_NAMES[lang]}`}
        className="language-menu-button inline-flex h-10 cursor-pointer list-none items-center gap-1 rounded-full border border-santan-300 px-3 text-xs font-bold text-gula-900 hover:bg-santan-100 dark:border-santan-700 dark:text-coconut dark:hover:bg-santan-800 [&::-webkit-details-marker]:hidden"
      >
        {LANGUAGE_SHORT[lang]}
        <ChevronDown className="size-3.5" aria-hidden />
      </summary>
      <ul className="language-menu-list absolute right-0 z-50 mt-2 flex w-48 flex-col rounded-card border border-santan-200 bg-white p-1 shadow-lg dark:border-santan-700 dark:bg-santan-900">
        {LOCALES.map((choice) => (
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
