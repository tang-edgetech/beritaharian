import type { MetadataRoute } from "next";
import { alertHref } from "@/lib/alert-links";
import { eventHref } from "@/lib/event-links";
import { sectionHref } from "@/lib/news";
import { businessHref, categoryHref } from "@/lib/place-links";
import { getSectors } from "@/lib/places";
import { getEnabledLanguages, getSitemapData, SITE_URL } from "@/lib/site-info";
import { getSiteList, siteHref } from "@/lib/sites";

/** /sitemap.xml: every public page, so search engines find new stories, places and alerts quickly. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [data, sites, sectors] = await Promise.all([getSitemapData(), getSiteList(), getSectors()]);
  const enabled = await getEnabledLanguages();
  const url = (path: string) => `${SITE_URL}${path}`;
  // each English page lists its Bahasa Melayu (/ms/...) and Chinese (/zh/...) copies (hreflang), for the languages switched on
  const withTranslations = (entries: MetadataRoute.Sitemap): MetadataRoute.Sitemap =>
    entries.map((entry) => {
      const path = entry.url.slice(SITE_URL.length) || "/";
      return {
        ...entry,
        alternates: {
          languages: {
            en: entry.url,
            ...(enabled.includes("ms") ? { ms: url(path === "/" ? "/ms" : `/ms${path}`) } : {}),
            ...(enabled.includes("zh") ? { "zh-Hans": url(path === "/" ? "/zh" : `/zh${path}`) } : {}),
          },
        },
      };
    });
  const date = (value: string | null | undefined) => (value ? new Date(value) : undefined);

  const fixed: MetadataRoute.Sitemap = [
    { url: url("/"), changeFrequency: "hourly", priority: 1 },
    { url: url("/news"), changeFrequency: "hourly", priority: 0.9 },
    { url: url("/business"), changeFrequency: "daily", priority: 0.8 },
    { url: url("/business/directory"), changeFrequency: "daily", priority: 0.6 },
    { url: url("/events"), changeFrequency: "daily", priority: 0.7 },
    { url: url("/events/all"), changeFrequency: "daily", priority: 0.5 },
    { url: url("/map"), changeFrequency: "daily", priority: 0.5 },
    { url: url("/map/list"), changeFrequency: "daily", priority: 0.5 },
    { url: url("/map/sights"), changeFrequency: "daily", priority: 0.5 },
    { url: url("/alerts"), changeFrequency: "hourly", priority: 0.7 },
    { url: url("/about"), changeFrequency: "monthly", priority: 0.3 },
    { url: url("/standards"), changeFrequency: "monthly", priority: 0.3 },
    { url: url("/privacy"), changeFrequency: "yearly", priority: 0.2 },
    { url: url("/terms"), changeFrequency: "yearly", priority: 0.2 },
  ];
  if (!data) return withTranslations(fixed);

  return withTranslations([
    ...fixed,
    ...data.categories.map((slug) => ({ url: url(sectionHref(slug)), changeFrequency: "hourly" as const, priority: 0.7 })),
    ...sectors.filter((s) => !s.is_sight).map((s) => ({ url: url(categoryHref(s)), changeFrequency: "daily" as const, priority: 0.6 })),
    ...data.areas.map((slug) => ({ url: url(`/areas/${slug}`), changeFrequency: "daily" as const, priority: 0.5 })),
    ...data.tags.map((slug) => ({ url: url(`/topics/${slug}`), changeFrequency: "weekly" as const, priority: 0.3 })),
    ...data.articles.map((a) => ({ url: url(`/news/${a.category ?? "local"}/${a.slug}`), lastModified: date(a.updated_at), priority: 0.8 })),
    ...data.places.map((p) => ({ url: url(businessHref(p.slug)), lastModified: date(p.updated_at), priority: 0.6 })),
    ...data.alerts.map((a) => ({ url: url(alertHref(a.ref)), lastModified: date(a.updated_at), priority: 0.5 })),
    ...(data.events ?? []).map((e) => ({ url: url(eventHref(e.slug)), lastModified: date(e.updated_at), priority: 0.6 })),
    ...sites.map((s) => ({ url: url(siteHref(s.slug)), lastModified: date(s.updated_at), priority: 0.6 })),
  ]);
}
