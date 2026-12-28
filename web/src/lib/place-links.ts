import type { CategoryColor, PlaceCard, Sector } from "@cendol/api-client";
import { msg, type Translate } from "@/i18n/translate";

/*
  Helpers for places that work on the server and in the browser.
  Filters that belong in a shareable link live in the address; the reader's location never does.
*/

/** The pages a business has under its own address. */
export type BusinessPage = "reviews" | "branches" | "news" | "write-review" | "claim" | "add-photos";

/** The one page for a business (or a sight): overview, reviews, branches and map, news and events. */
export function businessHref(slug: string, page?: BusinessPage): string {
  return page ? `/business/${slug}/${page}` : `/business/${slug}`;
}

/** Where a category's list lives: under Businesses, or under Map › Sights for museums, parks and landmarks. */
export function categoryHref(sector: { slug: string; is_sight?: boolean }): string {
  return pageAddress(sector.is_sight ? "sights" : "business", { sector: sector.slug });
}

/** Archived place pages only (see the redirects in next.config.ts). Everything else links with businessHref. */
export function placeHref(sector: string | null | undefined, slug: string): string {
  return `/places/${sector ?? "all"}/${slug}`;
}

export type PlaceSort = "recommended" | "rating" | "distance" | "newest" | "name";

export const SORTS: { value: PlaceSort; label: string }[] = [
  { value: "recommended", label: msg("Recommended") },
  { value: "rating", label: msg("Highest rated") },
  { value: "newest", label: msg("Newest") },
  { value: "name", label: msg("A to Z") },
];

export interface PlaceFilters {
  sector?: string;
  /** only museums, parks and landmarks */
  sights?: boolean;
  /** one row per business instead of one per branch */
  one_each?: boolean;
  area?: string;
  q?: string;
  open_now?: boolean;
  sort?: PlaceSort;
  page?: number;
  /** filterable sector details, e.g. { halal: "1", cuisine: "Nyonya" } */
  details?: Record<string, string>;
}

/** Turns filters into the API's query string (details[halal]=1 style). Location is added separately. */
export function placeQuery(filters: PlaceFilters, extra: Record<string, string | number | undefined> = {}): string {
  const params = new URLSearchParams();
  if (filters.sector) params.set("sector", filters.sector);
  if (filters.sights) params.set("sights", "1");
  if (filters.one_each) params.set("one_each", "1");
  if (filters.area) params.set("area", filters.area);
  if (filters.q) params.set("q", filters.q);
  if (filters.open_now) params.set("open_now", "1");
  if (filters.sort && filters.sort !== "recommended") params.set("sort", filters.sort);
  if (filters.page && filters.page > 1) params.set("page", String(filters.page));
  for (const [key, value] of Object.entries(filters.details ?? {})) {
    if (value !== "") params.set(`details[${key}]`, value);
  }
  for (const [key, value] of Object.entries(extra)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return params.toString();
}

/** Reads filters from a page address (?q=&area=&open=1&sort=&page=&halal=1). Detail keys come from the sector's fields. */
export function filtersFromSearch(search: Record<string, string | string[] | undefined>, sector: Sector | null): PlaceFilters {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
  const details: Record<string, string> = {};
  for (const field of sector?.fields ?? []) {
    if (field.filterable && one(search[field.key])) details[field.key] = one(search[field.key]);
  }
  const sort = one(search.sort) as PlaceSort;
  return {
    sector: sector?.slug,
    area: one(search.area) || undefined,
    q: one(search.q) || undefined,
    open_now: one(search.open) === "1",
    sort: SORTS.some((s) => s.value === sort) ? sort : "recommended",
    page: Math.max(1, Number(one(search.page)) || 1),
    details,
  };
}

/** The lists that share one design: businesses by category, everything on the map, sights, and the archived Places. */
export type ListSection = "business" | "map" | "sights" | "places";

function listBase(section: ListSection, sector?: string): string {
  switch (section) {
    case "business":
      return sector ? `/business/category/${sector}` : "/business/directory";
    case "map":
      return "/map/list";
    case "sights":
      return "/map/sights";
    case "places":
      return sector ? `/places/${sector}` : "/places";
  }
}

/** The page address for a set of filters (what goes in the browser's address bar). */
export function pageAddress(section: ListSection, filters: PlaceFilters): string {
  const base = listBase(section, filters.sector);
  const params = new URLSearchParams();
  if (filters.sector && (section === "map" || section === "sights")) params.set("sector", filters.sector);
  if (filters.q) params.set("q", filters.q);
  if (filters.area) params.set("area", filters.area);
  if (filters.open_now) params.set("open", "1");
  for (const [key, value] of Object.entries(filters.details ?? {})) if (value) params.set(key, value);
  if (filters.sort && filters.sort !== "recommended" && filters.sort !== "distance") params.set("sort", filters.sort);
  if (filters.page && filters.page > 1) params.set("page", String(filters.page));
  const search = params.toString();
  return search ? `${base}?${search}` : base;
}

/** "4.5 from 12 reviews", in the reader's language. */
export function ratingText(t: Translate, avg: number, count: number): string {
  if (!count) return t("No reviews yet");
  const vars = { avg: avg.toFixed(1), count };
  return count === 1 ? t("{avg} from {count} review", vars) : t("{avg} from {count} reviews", vars);
}

export function cardTone(card: Pick<PlaceCard, "sector">): CategoryColor {
  return card.sector?.color ?? "marigold";
}

/** Directions from wherever the reader is, in the map app on their phone. */
export function directionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

export function osmUrl(lat: number, lng: number): string {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}`;
}

/** WhatsApp link from a Malaysian number like 012-345 6789. */
export function whatsappUrl(number: string): string {
  let digits = number.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `6${digits}`;
  return `https://wa.me/${digits}`;
}

export function telUrl(number: string): string {
  return `tel:${number.replace(/[^\d+]/g, "")}`;
}

export function webUrl(value: string): string {
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

export const REVIEW_STATUS_LABEL: Record<string, { label: string; tone: string }> = {
  visible: { label: msg("Live"), tone: "bg-pandan-100 text-pandan-800 dark:bg-pandan-900 dark:text-pandan-100" },
  pending: { label: msg("Checking your receipt"), tone: "bg-marigold-100 text-marigold-800 dark:bg-gula-800 dark:text-marigold-100" },
  held: { label: msg("Waiting for a moderator"), tone: "bg-marigold-100 text-marigold-800 dark:bg-gula-800 dark:text-marigold-100" },
  returned: { label: msg("Sent back"), tone: "bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200" },
  removed: { label: msg("Taken down"), tone: "bg-santan-200 text-santan-800 dark:bg-santan-800 dark:text-santan-100" },
};

export const CLAIM_STATUS_LABEL: Record<string, { label: string; tone: string }> = {
  pending: { label: msg("Being checked"), tone: "bg-marigold-100 text-marigold-800 dark:bg-gula-800 dark:text-marigold-100" },
  approved: { label: msg("Approved"), tone: "bg-pandan-100 text-pandan-800 dark:bg-pandan-900 dark:text-pandan-100" },
  rejected: { label: msg("Not approved"), tone: "bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200" },
};

export const REPORT_REASONS = [
  { value: "fake", label: msg("Fake or not a real visit") },
  { value: "offensive", label: msg("Rude or hateful") },
  { value: "personal", label: msg("Shares personal information") },
  { value: "unrelated", label: msg("Not about this place") },
  { value: "other", label: msg("Something else") },
] as const;

/** Day names by the API's day number (0 = Sunday). Translate where shown: t(DAY_NAMES[day]). */
export const DAY_NAMES: string[] = [msg("Sunday"), msg("Monday"), msg("Tuesday"), msg("Wednesday"), msg("Thursday"), msg("Friday"), msg("Saturday")];

/** "350 m away" / "1.2 km away" in the reader's language, or null without a distance. */
export function distanceText(t: Translate, metres: number | null | undefined): string | null {
  if (metres === null || metres === undefined) return null;
  const distance = metres < 1000 ? `${Math.max(10, Math.round(metres / 10) * 10)} m` : `${(metres / 1000).toFixed(metres < 10000 ? 1 : 0)} km`;
  return t("{distance} away", { distance });
}
