import { BusinessFolders } from "@/components/places/business-folders";
import Link from "@/components/site/link";
import { Pager } from "@/components/site/pager";
import { alternatesFor, localePath } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import { plural } from "@/i18n/translate";
import { getAreas } from "@/lib/news";
import { getBusinesses, getSectors, type BusinessFilters, type BusinessSort } from "@/lib/places";
import { one, type SearchParams } from "@/types/routes";
import { ArrowLeft, Search, SlidersHorizontal, X } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

const SORTS: { value: BusinessSort; label: string }[] = [
  { value: "recommended", label: "Recommended" },
  { value: "rating", label: "Highest rated" },
  { value: "reviews", label: "Most reviewed" },
  { value: "newest", label: "Newest" },
  { value: "name", label: "A to Z" },
];

export async function generateMetadata(): Promise<Metadata> {
  const [t, tc, lang] = await Promise.all([getServerT(), getServerTitleCase(), getLang()]);
  return {
    title: tc(t("Business directory")),
    description: t("Every business in Melaka on Cendol Satay: who they are, their branches, reviews and news."),
    alternates: alternatesFor(lang, "/business/directory"),
  };
}

function filtersOf(search: Record<string, string | string[] | undefined>): BusinessFilters {
  const sort = one(search.sort) as BusinessSort;
  return {
    sector: one(search.sector) || undefined,
    area: one(search.area) || undefined,
    q: one(search.q).slice(0, 80) || undefined,
    open_now: one(search.open) === "1" || undefined,
    sort: SORTS.some((s) => s.value === sort) ? sort : "recommended",
    page: Math.max(1, Number(one(search.page)) || 1),
  };
}

function address(f: BusinessFilters, page?: number): string {
  const q = new URLSearchParams();
  if (f.q) q.set("q", f.q);
  if (f.sector) q.set("sector", f.sector);
  if (f.area) q.set("area", f.area);
  if (f.open_now) q.set("open", "1");
  if (f.sort && f.sort !== "recommended") q.set("sort", f.sort);
  if (page && page > 1) q.set("page", String(page));
  return q.size ? `/business/directory?${q}` : "/business/directory";
}

/** Every business, one card each (however many branches), with search, filters, sort and pages. Everything lives in the address. */
export default async function BusinessDirectoryPage({ searchParams }: { searchParams: SearchParams }) {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  return (
    <div className="business-directory site-container flex flex-col gap-6 py-6">
      <Link href="/business" className="back-link inline-flex items-center gap-1 self-start text-sm font-semibold text-santan-600 hover:underline dark:text-santan-300">
        <ArrowLeft className="size-4" aria-hidden />
        {tc(t("Business in Melaka"))}
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="headline text-4xl text-gula-900 sm:text-5xl dark:text-coconut">{tc(t("Business directory"))}</h1>
        <p className="page-lead">{t("Who's who in Melaka business. Each business has its own page with its story, branches, reviews and news.")}</p>
      </header>
      <Suspense fallback={<DirectorySkeleton />}>
        <Directory searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Directory({ searchParams }: { searchParams: SearchParams }) {
  const [search, t, tc, lang] = await Promise.all([searchParams, getServerT(), getServerTitleCase(), getLang()]);
  const filters = filtersOf(search);
  const [result, sectors, areas] = await Promise.all([getBusinesses(filters), getSectors(), getAreas()]);
  const mains = sectors.filter((s) => !s.parent);
  const filtered = Boolean(filters.q || filters.sector || filters.area || filters.open_now);
  const select = "h-11 w-full rounded-full border border-santan-300 bg-white px-4 text-sm font-semibold dark:border-santan-700 dark:bg-santan-900";

  return (
    <>
      <form action={localePath(lang, "/business/directory")} className="directory-filters grid gap-2 rounded-card border border-santan-200 bg-santan-100/60 p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto_auto] dark:border-santan-800 dark:bg-santan-900/60" role="search">
        <label className="relative sm:col-span-2 lg:col-span-1">
          <span className="sr-only">{t("Search businesses")}</span>
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-santan-500" aria-hidden />
          <input name="q" type="search" defaultValue={filters.q} placeholder={t("Search businesses")} className={`${select} pl-10 font-normal`} />
        </label>
        <label>
          <span className="sr-only">{t("Category")}</span>
          <select name="sector" defaultValue={filters.sector ?? ""} className={select}>
            <option value="">{t("All categories")}</option>
            {mains.map((main) => (
              <optgroup key={main.slug} label={main.name}>
                <option value={main.slug}>{t("All {sector}", { sector: main.name.toLowerCase() })}</option>
                {sectors
                  .filter((s) => s.parent === main.slug)
                  .map((s) => (
                    <option key={s.slug} value={s.slug}>
                      {s.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">{t("Area")}</span>
          <select name="area" defaultValue={filters.area ?? ""} className={select}>
            <option value="">{t("All of Melaka")}</option>
            {areas.map((group) => (
              <optgroup key={group.slug} label={group.name}>
                <option value={group.slug}>{t("All of {area}", { area: group.name })}</option>
                {group.children.map((a) => (
                  <option key={a.slug} value={a.slug}>
                    {a.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">{t("Sort")}</span>
          <select name="sort" defaultValue={filters.sort} className={select}>
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {tc(t(s.label))}
              </option>
            ))}
          </select>
        </label>
        <label className="directory-open-now inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border border-santan-300 bg-white px-4 text-sm font-bold whitespace-nowrap dark:border-santan-700 dark:bg-santan-900">
          <input type="checkbox" name="open" value="1" defaultChecked={filters.open_now} className="size-4 accent-pandan-600" />
          {tc(t("Open now"))}
        </label>
        <button type="submit" className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-gula-900 px-5 text-sm font-bold text-coconut hover:bg-gula-800 dark:bg-marigold-400 dark:text-gula-900">
          <SlidersHorizontal className="size-4" aria-hidden />
          {tc(t("Show"))}
        </button>
      </form>

      {!result ? (
        <p className="rounded-card bg-santan-100 p-6 text-center dark:bg-santan-900">{t("The directory is taking a moment. Please refresh in a minute.")}</p>
      ) : (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-santan-600 dark:text-santan-300">{plural(t, result.meta.total, "{count} business", "{count} businesses")}</p>
            {filtered ? (
              <Link href="/business/directory" className="inline-flex items-center gap-1 text-sm font-bold text-pandan-700 hover:underline dark:text-pandan-300">
                <X className="size-4" aria-hidden />
                {tc(t("Clear filters"))}
              </Link>
            ) : null}
          </div>
          {result.data.length ? (
            <BusinessFolders as="h2" cards={result.data} mixColours={Boolean(filters.sector)} />
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-card bg-santan-100 p-8 text-center dark:bg-santan-900">
              <p className="headline text-2xl">{tc(t("No businesses found"))}</p>
              <p className="text-santan-600 dark:text-santan-300">{t("Try another category or area, or fewer words.")}</p>
            </div>
          )}
          <Pager page={result.meta.current_page} last={result.meta.last_page} link={(n) => address(filters, n)} label={t("More businesses")} />
        </div>
      )}
    </>
  );
}

function DirectorySkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy>
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="h-72 animate-pulse rounded-card bg-santan-100 dark:bg-santan-900" />
      ))}
    </div>
  );
}
