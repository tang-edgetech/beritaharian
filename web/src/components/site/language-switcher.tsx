"use client";

import { HTML_LANG, LANGUAGE_NAMES, LANGUAGE_SHORT, LOCALES, localePath, type Lang } from "@/i18n/config";
import { useLang, useT } from "@/i18n/client";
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

/**
 * Language menu in the header: English, Bahasa Melayu, 中文. Opens the same page in the chosen language,
 * remembers the choice for plain links (the "lang" cookie read by src/proxy.ts), and saves it to the
 * reader's account so their emails and app notifications follow.
 */
export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const lang = useLang();
  const t = useT();
  const path = usePathname();
  const search = useSearchParams();
  const query = search?.toString();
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
    <details ref={menu} className={`language-switcher relative shrink-0 ${className}`}>
      <summary
        title={t("Language")}
        aria-label={`${t("Language")}: ${LANGUAGE_NAMES[lang]}`}
        className="language-switcher-button inline-flex h-10 cursor-pointer list-none items-center gap-1.5 rounded-full border border-santan-300 px-3 text-sm font-bold text-gula-900 hover:bg-santan-100 dark:border-santan-700 dark:text-coconut dark:hover:bg-santan-800 [&::-webkit-details-marker]:hidden"
      >
        <Languages className="size-4" aria-hidden />
        <span>{LANGUAGE_SHORT[lang]}</span>
        <ChevronDown className="size-3.5" aria-hidden />
      </summary>
      <ul className="language-switcher-menu absolute right-0 z-50 mt-2 flex w-48 flex-col rounded-card border border-santan-200 bg-white p-1 shadow-lg dark:border-santan-700 dark:bg-santan-900">
        {LOCALES.map((choice) => (
          <li key={choice}>
            {/* a full page load, so the whole page (and its cached data) switches language together */}
            <a
              href={`${localePath(choice, path)}${query ? `?${query}` : ""}`}
              hrefLang={HTML_LANG[choice]}
              lang={HTML_LANG[choice]}
              aria-current={choice === lang ? "true" : undefined}
              onClick={() => rememberLanguage(choice)}
              className={`language-switcher-option flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-santan-100 dark:hover:bg-santan-800 ${
                choice === lang ? "is-current text-pandan-700 dark:text-pandan-300" : "text-gula-900 dark:text-coconut"
              }`}
            >
              {LANGUAGE_NAMES[choice]}
              {choice === lang ? <Check className="size-4" aria-hidden /> : null}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
