import { msg } from "@/i18n/translate";

/* Filters and sorting for every list of stories (Latest, a section, an area, a topic, search). They live in the page address, so a filtered list can be shared. Safe on the server and in the browser. */

export type NewsWhen = "today" | "week" | "month";
export type NewsLabel = "verified" | "developing" | "corrected";
export type NewsSort = "newest" | "popular" | "oldest";
export type NewsView = "cards" | "list";

export interface NewsFilters {
  q?: string;
  category?: string;
  area?: string;
  when?: NewsWhen;
  label?: NewsLabel;
  sort?: NewsSort;
  view?: NewsView;
  page?: number;
}

export const NEWS_WHEN: { value: NewsWhen | undefined; label: string }[] = [
  { value: undefined, label: msg("Any time") },
  { value: "today", label: msg("Today") },
  { value: "week", label: msg("This week") },
  { value: "month", label: msg("This month") },
];

export const NEWS_LABELS: { value: NewsLabel | undefined; label: string }[] = [
  { value: undefined, label: msg("All stories") },
  { value: "verified", label: msg("Verified") },
  { value: "developing", label: msg("Developing") },
  { value: "corrected", label: msg("Corrected") },
];

export const NEWS_SORTS: { value: NewsSort; label: string }[] = [
  { value: "newest", label: msg("Newest") },
  { value: "popular", label: msg("Most read") },
  { value: "oldest", label: msg("Oldest") },
];

const pick = <T extends string>(
  value: string,
  allowed: readonly T[],
): T | undefined => (allowed.includes(value as T) ? (value as T) : undefined);

export function newsFiltersFromSearch(
  search: Record<string, string | string[] | undefined>,
): NewsFilters {
  const one = (v: string | string[] | undefined) =>
    (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
  return {
    q: one(search.q).slice(0, 100) || undefined,
    category: one(search.category) || undefined,
    area: one(search.area) || undefined,
    when: pick(one(search.when), ["today", "week", "month"] as const),
    label: pick(one(search.label), [
      "verified",
      "developing",
      "corrected",
    ] as const),
    sort: pick(one(search.sort), ["popular", "oldest"] as const),
    view: pick(one(search.view), ["list"] as const),
    page: Math.max(1, Number(one(search.page)) || 1),
  };
}

/** The page address for these filters, e.g. /news/local?when=week&sort=popular. Defaults are left out. */
export function newsAddress(basePath: string, filters: NewsFilters): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.category) params.set("category", filters.category);
  if (filters.area) params.set("area", filters.area);
  if (filters.when) params.set("when", filters.when);
  if (filters.label) params.set("label", filters.label);
  if (filters.sort && filters.sort !== "newest")
    params.set("sort", filters.sort);
  if (filters.view === "list") params.set("view", "list");
  if (filters.page && filters.page > 1)
    params.set("page", String(filters.page));
  const search = params.toString();
  return search ? `${basePath}?${search}` : basePath;
}

/** True when the reader has narrowed the list (sorting and the view don't count). */
export function hasNewsFilters(filters: NewsFilters): boolean {
  return Boolean(
    filters.q ||
    filters.category ||
    filters.area ||
    filters.when ||
    filters.label,
  );
}
