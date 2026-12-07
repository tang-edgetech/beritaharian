import type { SitePageKey } from "@cendol/api-client";

/** /site/{slug} for a business website's home page, /site/{slug}/{page} for the others. */
export function siteHref(slug: string, page: SitePageKey = "home"): string {
  return page === "home" ? `/site/${slug}` : `/site/${slug}/${page}`;
}
