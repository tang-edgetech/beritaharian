import type { PublicSite } from "@cendol/api-client";
import { cacheLife, cacheTag } from "next/cache";
import { getLang } from "@/i18n/server";

/*
  Business websites at /site/{slug}, fetched on the server and cached. The API drops "sites" /
  "site-{slug}" when an owner's change is approved, the plan changes or the listing is edited.
*/

const API = (process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1").replace(/\/$/, "");

/** The published website, "not-found" when there is none online, or null when the API can't be reached. */
export async function getSite(slug: string): Promise<PublicSite | "not-found" | null> {
  "use cache";
  cacheTag("sites", `site-${slug}`, `place-${slug}`);
  try {
    const response = await fetch(`${API}/public/sites/${encodeURIComponent(slug)}`, {
      headers: { Accept: "application/json", "X-Locale": await getLang() },
    });
    if (response.status === 404) {
      cacheLife("minutes");
      return "not-found";
    }
    if (!response.ok) {
      cacheLife("seconds");
      return null;
    }
    cacheLife("hours");
    return ((await response.json()) as { data: PublicSite }).data;
  } catch {
    cacheLife("seconds");
    return null;
  }
}

/** Every website that is online, for sitemap.xml. */
export async function getSiteList(): Promise<{ slug: string; updated_at: string | null }[]> {
  "use cache";
  cacheTag("sites");
  try {
    const response = await fetch(`${API}/public/sites`, { headers: { Accept: "application/json" } });
    if (!response.ok) {
      cacheLife("seconds");
      return [];
    }
    cacheLife("hours");
    return ((await response.json()) as { data: { slug: string; updated_at: string | null }[] }).data;
  } catch {
    cacheLife("seconds");
    return [];
  }
}


export { siteHref } from "./site-links";
