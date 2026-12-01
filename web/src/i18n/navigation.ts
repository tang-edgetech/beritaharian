"use client";

import {
  usePathname as useNextPathname,
  useRouter as useNextRouter,
} from "next/navigation";
import { useMemo } from "react";
import { localePath, splitLocale } from "./config";
import { useLang } from "./client";

/*
  Drop-in replacements for next/navigation's useRouter and usePathname that keep the reader in their language:
  router.push("/account") goes to /ms/account for Bahasa Melayu readers, and usePathname() returns the path
  without the /ms, so checks like pathname.startsWith("/places") keep working.
  Server code (redirect, permanentRedirect) must wrap its path in localePath(lang, path) itself.
*/

export { notFound, useParams, useSearchParams, useSelectedLayoutSegment, useSelectedLayoutSegments } from "next/navigation";

export function useRouter() {
  const router = useNextRouter();
  const lang = useLang();
  return useMemo(
    () => ({
      ...router,
      push: (href: string, options?: Parameters<typeof router.push>[1]) => router.push(localePath(lang, href), options),
      replace: (href: string, options?: Parameters<typeof router.replace>[1]) => router.replace(localePath(lang, href), options),
      prefetch: (href: string, options?: Parameters<typeof router.prefetch>[1]) => router.prefetch(localePath(lang, href), options),
    }),
    [router, lang],
  );
}

/** The current path without the language prefix ("/ms/places" → "/places"). */
export function usePathname(): string {
  return splitLocale(useNextPathname() ?? "/").path;
}
