import type { NewsSitemapItem, PublicSettings, SitemapData } from "@cendol/api-client";
import { cacheLife, cacheTag } from "next/cache";
import { enabledFrom, type Lang } from "@/i18n/config";

/*
  Site-wide facts for SEO and the About / legal pages: the public settings (contact details,
  company name and SSM number) and the lists behind sitemap.xml. Cached on the server.
*/

const API = (process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1").replace(/\/$/, "");

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

/** Search engines are kept out unless this is the live site (set NEXT_PUBLIC_ALLOW_INDEXING=true there only). */
export const ALLOW_INDEXING = process.env.NEXT_PUBLIC_ALLOW_INDEXING === "true";

async function getJson<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`${API}/${path}`, { headers: { Accept: "application/json" } });
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}

export interface SiteInfo {
  siteName: string;
  contactEmail: string | null;
  contactPhone: string | null;
  businessName: string;
  registrationNo: string | null;
  address: string | null;
  social: Record<string, string | null>;
  /** Admin › Settings › Extra: search engine ownership codes and visitor-counting IDs. */
  tracking: Tracking;
}

export interface Tracking {
  googleVerification: string | null;
  bingVerification: string | null;
  googleAnalytics: string | null;
  tagManager: string | null;
  metaPixel: string | null;
  tiktokPixel: string | null;
  clarity: string | null;
}

export async function getSiteInfo(): Promise<SiteInfo> {
  "use cache";
  cacheTag("settings");
  const result = await getJson<{ data: PublicSettings }>("settings/public");
  if (result) cacheLife("hours");
  else cacheLife("seconds");
  const general = (result?.data.general ?? {}) as Record<string, unknown>;
  const company = (result?.data.company ?? {}) as Record<string, unknown>;
  const extra = (result?.data.extra ?? {}) as Record<string, unknown>;
  const text = (value: unknown) => (typeof value === "string" && value.trim() !== "" ? value.trim() : null);
  return {
    siteName: text(general.site_name) ?? "Cendol Satay",
    contactEmail: text(general.contact_email),
    contactPhone: text(general.contact_phone),
    businessName: text(company.business_name) ?? "Cendol Satay",
    registrationNo: text(company.registration_no),
    address: text(company.address),
    social: (general.social_links as Record<string, string | null> | undefined) ?? {},
    tracking: {
      googleVerification: text(extra.google_site_verification),
      bingVerification: text(extra.bing_site_verification),
      googleAnalytics: text(extra.google_analytics_id),
      tagManager: text(extra.google_tag_manager_id),
      metaPixel: text(extra.meta_pixel_id),
      tiktokPixel: text(extra.tiktok_pixel_id),
      clarity: text(extra.clarity_project_id),
    },
  };
}

export async function getSitemapData(): Promise<SitemapData | null> {
  "use cache";
  cacheTag("news", "sitemap");
  const result = await getJson<{ data: SitemapData }>("public/sitemap");
  if (result) cacheLife("hours");
  else cacheLife("seconds");
  return result?.data ?? null;
}

export async function getNewsSitemap(): Promise<NewsSitemapItem[]> {
  "use cache";
  cacheTag("news");
  const result = await getJson<{ data: NewsSitemapItem[] }>("public/sitemap/news");
  if (result) cacheLife("minutes");
  else cacheLife("seconds");
  return result?.data ?? [];
}

/** A <script type="application/ld+json"> body that can't break out of the script tag. */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** Languages switched on in Admin › Settings › General. English is always on; if the API can't be reached, all are shown. */
export async function getEnabledLanguages(): Promise<Lang[]> {
  "use cache";
  cacheTag("settings");
  const result = await getJson<{ data: PublicSettings }>("settings/public");
  if (result) cacheLife("hours");
  else cacheLife("seconds");
  return enabledFrom(result?.data.general?.enabled_locales);
}
