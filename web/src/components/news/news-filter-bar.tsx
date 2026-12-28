"use client";

import type { AreaGroup, CategoryRef } from "@cendol/api-client";
import {
  LayoutGrid,
  List,
  Loader2,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useOptimistic, useState, useTransition, type FormEvent } from "react";
import { useT, useTitleCase } from "@/i18n/client";
import { useRouter } from "@/i18n/navigation";
import {
  hasNewsFilters,
  NEWS_LABELS,
  NEWS_SORTS,
  NEWS_WHEN,
  newsAddress,
  type NewsFilters,
} from "@/lib/news-filters";

interface NewsFilterBarProps {
  /** Address of this list, e.g. /news/local. */
  basePath: string;
  filters: NewsFilters;
  areas: AreaGroup[];
  /** Offer a section picker (Latest, areas, topics, search); left out on a section's own page. */
  categories?: CategoryRef[];
  /** Hide the area picker, e.g. on an area's own page. */
  hideArea?: boolean;
  /** Hide the search box when the page already has one (the search page). */
  hideSearch?: boolean;
  searchPlaceholder?: string;
}

/**
 * The filter bar above every list of stories: search, sort and cards-or-list in one row; when, how sure we are,
 * area and section behind the Filters button (sort and cards-or-list too on a phone). Everything lives in the page address, so a filtered list can be shared or bookmarked.
 */
export function NewsFilterBar({
  basePath,
  filters: serverFilters,
  areas,
  categories,
  hideArea,
  hideSearch,
  searchPlaceholder,
}: NewsFilterBarProps) {
  const t = useT();
  const tc = useTitleCase();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [filters, setOptimistic] = useOptimistic(serverFilters);
  const [q, setQ] = useState(serverFilters.q ?? "");
  // one row until the reader asks for more, so stories start near the top
  const [open, setOpen] = useState(false);

  function go(next: Partial<NewsFilters>) {
    const merged: NewsFilters = { ...filters, page: 1, ...next };
    startTransition(() => {
      setOptimistic(merged);
      router.replace(newsAddress(basePath, merged), { scroll: false });
    });
  }

  function search(event: FormEvent) {
    event.preventDefault();
    go({ q: q.trim() || undefined });
  }

  const narrowed = hasNewsFilters(filters);
  const extraCount = [
    filters.when,
    filters.label,
    filters.area,
    filters.category,
  ].filter(Boolean).length;

  const sortSwitch = (
    <div
      className="news-sort inline-flex rounded-full bg-santan-200 p-1 dark:bg-santan-800"
      role="group"
      aria-label={t("Sort stories")}
    >
      {NEWS_SORTS.map((s) => {
        const active = (filters.sort ?? "newest") === s.value;
        return (
          <button
            key={s.value}
            type="button"
            onClick={() => go({ sort: s.value })}
            aria-pressed={active}
            className={`news-sort-option inline-flex h-8 items-center rounded-full px-3 text-sm font-bold whitespace-nowrap ${active ? "is-active bg-white text-gula-900 shadow dark:bg-santan-950 dark:text-coconut" : "text-santan-600 dark:text-santan-300"}`}
          >
            {tc(t(s.label))}
          </button>
        );
      })}
    </div>
  );
  const viewSwitch = (
    <div
      className="news-view inline-flex rounded-full bg-santan-200 p-1 dark:bg-santan-800"
      role="group"
      aria-label={t("Show stories as")}
    >
      <ViewButton
        active={filters.view !== "list"}
        label={t("Cards")}
        onClick={() => go({ view: undefined, page: filters.page })}
      >
        <LayoutGrid className="size-4" aria-hidden />
      </ViewButton>
      <ViewButton
        active={filters.view === "list"}
        label={t("List")}
        onClick={() => go({ view: "list", page: filters.page })}
      >
        <List className="size-4" aria-hidden />
      </ViewButton>
    </div>
  );

  return (
    <div
      className="news-filter-bar sticky top-[6.75rem] z-30 -mx-4 flex flex-col gap-3 border-b border-santan-200 bg-santan-50/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 dark:border-santan-800 dark:bg-santan-950/95"
      aria-busy={pending}
    >
      <div className="news-filter-top flex flex-wrap items-center gap-2">
        {hideSearch ? null : (
          <form
            onSubmit={search}
            role="search"
            className="news-filter-search relative min-w-0 flex-1 basis-40"
          >
            <label htmlFor="news-filter-q" className="sr-only">
              {t("Search these stories")}
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-santan-500"
              aria-hidden
            />
            <input
              id="news-filter-q"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={searchPlaceholder ?? t("Search these stories")}
              className="h-10 w-full rounded-full border border-santan-300 bg-white pr-4 pl-9 text-sm outline-none focus:border-pandan-500 focus:ring-2 focus:ring-pandan-200 dark:border-santan-700 dark:bg-santan-900 dark:focus:ring-pandan-900"
            />
          </form>
        )}

        <div className="hidden items-center gap-2 sm:flex">
          {sortSwitch}
          {viewSwitch}
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="news-filter-more"
          className={`news-filter-toggle inline-flex h-10 items-center gap-1.5 rounded-full border px-3 text-sm font-bold ${extraCount ? "border-pandan-600 bg-pandan-600 text-white" : "border-santan-300 dark:border-santan-700"}`}
        >
          <SlidersHorizontal className="size-4" aria-hidden />
          {extraCount
            ? tc(t("Filters ({count})", { count: extraCount }))
            : tc(t("Filters"))}
        </button>

        {narrowed ? (
          <button
            type="button"
            onClick={() => {
              setQ("");
              go({
                q: undefined,
                category: undefined,
                area: undefined,
                when: undefined,
                label: undefined,
              });
            }}
            title={tc(t("Clear filters"))}
            aria-label={tc(t("Clear filters"))}
            className="news-filter-clear inline-flex size-10 items-center justify-center rounded-full text-santan-600 hover:bg-santan-200 dark:text-santan-300 dark:hover:bg-santan-800"
          >
            <X className="size-4" aria-hidden />
          </button>
        ) : null}

        {pending ? (
          <Loader2
            className="size-4 animate-spin text-santan-500"
            aria-label={t("Loading…")}
          />
        ) : null}
      </div>

      <div
        id="news-filter-more"
        className={`news-filter-more flex-wrap items-center gap-2 ${open ? "flex" : "hidden"}`}
      >
        <div className="flex w-full flex-wrap items-center gap-2 sm:hidden">
          {sortSwitch}
          {viewSwitch}
        </div>

        <ChipGroup label={t("When")}>
          {NEWS_WHEN.map((w) => (
            <Chip
              key={w.label}
              active={filters.when === w.value}
              onClick={() => go({ when: w.value })}
            >
              {tc(t(w.label))}
            </Chip>
          ))}
        </ChipGroup>

        <span
          className="hidden h-6 w-px bg-santan-300 md:block dark:bg-santan-700"
          aria-hidden
        />

        <ChipGroup label={t("How sure we are")}>
          {NEWS_LABELS.map((l) => (
            <Chip
              key={l.label}
              active={filters.label === l.value}
              onClick={() => go({ label: l.value })}
            >
              {tc(t(l.label))}
            </Chip>
          ))}
        </ChipGroup>

        {categories?.length ? (
          <label className="news-filter-category inline-flex">
            <span className="sr-only">{t("Section")}</span>
            <select
              value={filters.category ?? ""}
              onChange={(e) => go({ category: e.target.value || undefined })}
              className="filter-select h-9 max-w-48 rounded-full border border-santan-300 bg-white px-3 text-sm font-semibold dark:border-santan-700 dark:bg-santan-950"
            >
              <option value="">{tc(t("All sections"))}</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {tc(c.name)}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {hideArea ? null : (
          <label className="news-filter-area inline-flex">
            <span className="sr-only">{t("Area")}</span>
            <select
              value={filters.area ?? ""}
              onChange={(e) => go({ area: e.target.value || undefined })}
              className="filter-select h-9 max-w-48 rounded-full border border-santan-300 bg-white px-3 text-sm font-semibold dark:border-santan-700 dark:bg-santan-950"
            >
              <option value="">{tc(t("All of Melaka"))}</option>
              {areas.map((d) => (
                <optgroup key={d.slug} label={tc(d.name)}>
                  <option value={d.slug}>
                    {tc(t("All of {area}", { area: d.name }))}
                  </option>
                  {d.children.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {tc(c.name)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
        )}
      </div>
    </div>
  );
}

function ChipGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="news-chip-group flex flex-wrap gap-1.5"
      role="group"
      aria-label={label}
    >
      {children}
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`news-chip inline-flex h-9 items-center rounded-full border px-3 text-sm font-semibold whitespace-nowrap ${active ? "is-active border-gula-900 bg-gula-900 text-white dark:border-coconut dark:bg-coconut dark:text-gula-900" : "border-santan-300 hover:bg-santan-100 dark:border-santan-700 dark:hover:bg-santan-800"}`}
    >
      {children}
    </button>
  );
}

function ViewButton({
  active,
  label,
  onClick,
  children,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className={`news-view-option inline-flex size-8 items-center justify-center rounded-full ${active ? "is-active bg-white text-gula-900 shadow dark:bg-santan-950 dark:text-coconut" : "text-santan-600 dark:text-santan-300"}`}
    >
      {children}
    </button>
  );
}
