import type { BusinessCard, BusinessProfile, FeaturedStripPlace, GooglePlaceSummary, PlaceCard, PlaceDetail, PlacePin, PublicReview, Sector, SectorsMeta, SimplePage } from "@cendol/api-client";
import { cacheLife, cacheTag } from "next/cache";
import { placeQuery, type PlaceFilters } from "./place-links";
import { getLang } from "@/i18n/server";

/*
  Places for the public site, fetched on the server and cached for a minute.
  The API asks the site to drop "places" / "place-{slug}" as soon as a listing or review changes.
  "Near me" and other per-reader lists are fetched in the browser instead (see places-explorer).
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

function lifetime(ok: boolean) {
  if (ok) cacheLife("minutes");
  else cacheLife("seconds");
}

/** Every active category, main ones and their sub-categories, plus the quick-pick slugs chosen in the admin. */
async function getSectorIndex(): Promise<{ data: Sector[]; meta: SectorsMeta }> {
  "use cache";
  cacheTag("places", "sectors", "settings");
  const result = await getJson<{ data: Sector[]; meta?: SectorsMeta }>("public/sectors");
  lifetime(result.ok);
  return result.ok ? { data: result.data.data, meta: result.data.meta ?? { quick_picks: [] } } : { data: [], meta: { quick_picks: [] } };
}

export async function getSectors(): Promise<Sector[]> {
  return (await getSectorIndex()).data;
}

/** The categories for the quick-pick buttons under the search box, in the admin's order. */
export async function getQuickPicks(): Promise<Sector[]> {
  const { data, meta } = await getSectorIndex();
  return meta.quick_picks.map((slug) => data.find((s) => s.slug === slug)).filter((s): s is Sector => Boolean(s));
}

export async function getPlaces(filters: PlaceFilters): Promise<SimplePage<PlaceCard> | null> {
  "use cache";
  cacheTag("places");
  const result = await getJson<SimplePage<PlaceCard>>(`public/places?${placeQuery(filters, { per_page: 20 })}`);
  lifetime(result.ok);
  return result.ok ? result.data : null;
}

/** The labelled Featured strip: businesses on plans with a featured tier, all of Melaka or one category. */
export async function getFeaturedPlaces(sector?: string): Promise<FeaturedStripPlace[]> {
  "use cache";
  cacheTag("places", "featured");
  const result = await getJson<{ data: FeaturedStripPlace[] }>(`public/places/featured${sector ? `?sector=${encodeURIComponent(sector)}` : ""}`);
  lifetime(result.ok);
  return result.ok ? result.data.data : [];
}

export async function getPins(filters: PlaceFilters): Promise<PlacePin[]> {
  "use cache";
  cacheTag("places");
  const result = await getJson<{ data: PlacePin[] }>(`public/places/pins?${placeQuery({ ...filters, page: undefined })}`);
  lifetime(result.ok);
  return result.ok ? result.data.data : [];
}

export async function getPlace(slug: string): Promise<PlaceDetail | "not-found" | null> {
  "use cache";
  cacheTag("places", `place-${slug}`);
  const result = await getJson<{ data: PlaceDetail }>(`public/places/${encodeURIComponent(slug)}`);
  lifetime(result.ok || (!result.ok && result.status === 404));
  if (result.ok) return result.data.data;
  return result.status === 404 ? "not-found" : null;
}

/** A business's own page. Dropped from the cache with its place page. */
export async function getBusiness(slug: string): Promise<BusinessProfile | "not-found" | null> {
  "use cache";
  cacheTag("places", `place-${slug}`);
  const result = await getJson<{ data: BusinessProfile }>(`public/businesses/${encodeURIComponent(slug)}`);
  lifetime(result.ok || (!result.ok && result.status === 404));
  if (result.ok) return result.data.data;
  return result.status === 404 ? "not-found" : null;
}

export type BusinessSort = "recommended" | "rating" | "reviews" | "newest" | "name";
export type BusinessFilters = { sector?: string; area?: string; q?: string; open_now?: boolean; sort?: BusinessSort; page?: number; perPage?: number };

/** The business directory: one entry per business. */
export async function getBusinesses(f: BusinessFilters): Promise<SimplePage<BusinessCard> | null> {
  "use cache";
  cacheTag("places");
  const query = new URLSearchParams();
  if (f.sector) query.set("sector", f.sector);
  if (f.area) query.set("area", f.area);
  if (f.q) query.set("q", f.q);
  if (f.open_now) query.set("open_now", "1");
  if (f.sort && f.sort !== "recommended") query.set("sort", f.sort);
  if (f.page && f.page > 1) query.set("page", String(f.page));
  query.set("per_page", String(f.perPage ?? 24));
  const result = await getJson<{ data: BusinessCard[]; meta: SimplePage<BusinessCard>["meta"] }>(`public/businesses?${query}`);
  lifetime(result.ok);
  return result.ok ? result.data : null;
}

export type ReviewSort = "newest" | "helpful" | "highest" | "lowest";

export async function getPlaceReviews(slug: string, sort: ReviewSort, rating: number, page: number): Promise<SimplePage<PublicReview> | null> {
  "use cache";
  cacheTag("places", `place-${slug}`);
  const params = new URLSearchParams({ sort });
  if (rating) params.set("rating", String(rating));
  if (page > 1) params.set("page", String(page));
  const result = await getJson<SimplePage<PublicReview>>(`public/places/${encodeURIComponent(slug)}/reviews?${params.toString()}`);
  lifetime(result.ok);
  return result.ok ? result.data : null;
}

/** Google's rating and a few photos for a place linked to Google Maps, or null (not linked, turned off, or Google is down). */
export async function getGoogleSummary(slug: string): Promise<GooglePlaceSummary | null> {
  "use cache";
  cacheTag("places", `place-${slug}`);
  const result = await getJson<{ data: GooglePlaceSummary | null }>(`public/places/${encodeURIComponent(slug)}/google`);
  lifetime(result.ok);
  return result.ok ? result.data.data : null;
}
