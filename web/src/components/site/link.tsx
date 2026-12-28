"use client";

import { localePath } from "@/i18n/config";
import { useLang } from "@/i18n/client";
import NextLink from "next/link";
import type { ComponentProps } from "react";

/** Starts the page transition (app/page-transition.css). */
const TO_ANOTHER_PAGE = ["page"];

/**
 * next/link that keeps the reader in their language: href="/places" points to /ms/places on Bahasa Melayu pages.
 * Going to another page plays the page transition; links that stay in place (filters, with scroll={false}) don't.
 * Use it everywhere on the public site instead of next/link. Full URLs and #anchors are left as they are.
 */
export default function Link({ href, ...props }: ComponentProps<typeof NextLink>) {
  const lang = useLang();
  const localized =
    typeof href === "string" ? localePath(lang, href) : href.pathname ? { ...href, pathname: localePath(lang, href.pathname) } : href;
  return <NextLink href={localized} transitionTypes={props.scroll === false ? undefined : TO_ANOTHER_PAGE} {...props} />;
}
