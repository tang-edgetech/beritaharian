import type { AreaGroup, HomeData, NewsCategory, Paginated, PublicArticle, PublicBanner, PublicMarqueeItem, PublicPopup } from "@cendol/api-client";
import { cacheLife, cacheTag } from "next/cache";
import { getLang } from "@/i18n/server";

/*
  News for the public site, fetched on the server and cached.
  Stories are refreshed every minute (and straight away when the API tells us something changed),
  so a busy news day doesn't send every reader's request to Laravel.
*/

const API = (process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1").replace(/\/$/, "");

type Result<T> = { ok: true; data: T } | { ok: false; status: number };

async function getJson<T>(path: string): Promise<Result<T>> {
  try {
    // the reader's language goes into the request, and into this cache entry's key
    const response = await fetch(`${API}/${path}`, { headers: { Accept: "application/json", "X-Locale": await getLang() } });
    if (!response.ok) return { ok: false, status: response.status };
    return { ok: true, data: (await response.json()) as T };
  } catch {
    return { ok: false, status: 0 };
  }
}

/** On failure, cache only for seconds so the page recovers as soon as the API is back. */
function lifetime(ok: boolean) {
  if (ok) cacheLife("minutes");
  else cacheLife("seconds");
}

export async function getHome(): Promise<HomeData | null> {
  "use cache";
  cacheTag("news");
  const result = await getJson<{ data: HomeData }>("public/home");
  lifetime(result.ok);
  return result.ok ? result.data.data : null;
}

export async function getCategories(): Promise<NewsCategory[]> {
  "use cache";
  cacheTag("news", "categories");
  const result = await getJson<{ data: NewsCategory[] }>("public/categories");
  lifetime(result.ok);
  return result.ok ? result.data.data : [];
}

/** The running marquee under the header: urgent notices, hot deals and limited offers. */
export async function getMarquee(): Promise<PublicMarqueeItem[]> {
  "use cache";
  cacheTag("marquee");
  const result = await getJson<{ data: PublicMarqueeItem[] }>("public/marquee");
  lifetime(result.ok);
  return result.ok ? result.data.data : [];
}

/** Landing popups, highest priority first. The page picks the one that fits; dropped from the cache when staff change one. */
export async function getPopups(): Promise<PublicPopup[]> {
  "use cache";
  cacheTag("popups");
  const result = await getJson<{ data: PublicPopup[] }>("public/popups");
  lifetime(result.ok);
  return result.ok ? result.data.data : [];
}

export async function getAreas(): Promise<AreaGroup[]> {
  "use cache";
  cacheTag("areas");
  const result = await getJson<{ data: AreaGroup[] }>("public/areas");
  if (result.ok) cacheLife("days");
  else cacheLife("seconds");
  return result.ok ? result.data.data : [];
}

export interface ArticleListQuery {
  category?: string;
  area?: string;
  tag?: string;
  q?: string;
  when?: "today" | "week" | "month";
  label?: "verified" | "developing" | "corrected";
  sort?: "newest" | "popular" | "oldest";
  page?: number;
}

export async function getArticles(query: ArticleListQuery): Promise<Paginated<PublicArticle> | null> {
  "use cache";
  cacheTag("news");
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "" && value !== null) params.set(key, String(value));
  }
  const result = await getJson<Paginated<PublicArticle>>(`public/articles?${params.toString()}`);
  lifetime(result.ok);
  return result.ok ? result.data : null;
}

export type ArticlePage = { article: PublicArticle; related: PublicArticle[] } | "not-found" | null;

export async function getArticle(slug: string): Promise<ArticlePage> {
  "use cache";
  cacheTag("news", `article-${slug}`);
  const result = await getJson<{ data: PublicArticle; related: PublicArticle[] }>(`public/articles/${encodeURIComponent(slug)}`);
  lifetime(result.ok || (!result.ok && result.status === 404));
  if (result.ok) return { article: result.data.data, related: result.data.related };
  return result.status === 404 ? "not-found" : null;
}

export async function getTag(slug: string): Promise<{ name: string; slug: string } | null> {
  "use cache";
  cacheTag("news");
  const result = await getJson<{ data: { name: string; slug: string } }>(`public/tags/${encodeURIComponent(slug)}`);
  lifetime(result.ok);
  return result.ok ? result.data.data : null;
}

/** A news section's page. Business has its own home at /business (a finder for shops and services, with its news). */
export function sectionHref(slug: string): string {
  return slug === "business" ? "/business" : `/news/${slug}`;
}

export function articleHref(article: Pick<PublicArticle, "slug" | "category">): string {
  return `/news/${article.category?.slug ?? "local"}/${article.slug}`;
}

/** The home page slider's banners, in order. Dropped from the cache when staff change one. */
/** Promotions pinned to the top of one news section (e.g. Events), for their dates only. */
export async function getSectionBanners(section: string): Promise<PublicBanner[]> {
  "use cache";
  cacheTag("banners");
  const result = await getJson<{ data: PublicBanner[] }>(`public/banners?section=${encodeURIComponent(section)}`);
  lifetime(result.ok);
  return result.ok ? result.data.data : [];
}

export async function getBanners(): Promise<PublicBanner[]> {
  "use cache";
  cacheTag("banners");
  const result = await getJson<{ data: PublicBanner[] }>("public/banners");
  lifetime(result.ok);
  return result.ok ? result.data.data : [];
}
