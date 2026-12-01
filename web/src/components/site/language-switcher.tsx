"use client";

import { localePath, type Lang } from "@/i18n/config";
import { useLang } from "@/i18n/client";
import { usePathname } from "@/i18n/navigation";
import { readerApi, session } from "@/lib/auth";
import { Languages } from "lucide-react";
import { useSearchParams } from "next/navigation";

/**
 * "BM" on English pages, "EN" on Bahasa Melayu pages. Opens the same page in the other language,
 * remembers the choice for plain links (the "lang" cookie read by src/proxy.ts), and saves it to
 * the reader's account so their emails and app notifications follow.
 */
export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const lang = useLang();
  const path = usePathname();
  const search = useSearchParams();
  const other: Lang = lang === "ms" ? "en" : "ms";
  const query = search?.toString();
  const href = `${localePath(other, path)}${query ? `?${query}` : ""}`;
  const label = other === "ms" ? "Baca dalam Bahasa Melayu" : "Read in English";

  function remember() {
    document.cookie = `lang=${other}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    if (session.token()) void readerApi.put("account/language", { locale: other }).catch(() => undefined);
  }

  return (
    // a full page load, so the whole page (and its cached data) switches language together
    <a
      href={href}
      hrefLang={other}
      lang={other}
      onClick={remember}
      title={label}
      aria-label={label}
      className={`language-switcher inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-santan-300 px-3 text-sm font-bold text-gula-900 hover:bg-santan-100 dark:border-santan-700 dark:text-coconut dark:hover:bg-santan-800 ${className}`}
    >
      <Languages className="size-4" aria-hidden />
      <span>{other === "ms" ? "BM" : "EN"}</span>
    </a>
  );
}
