"use client";

import type {
  AreaGroup,
  PlaceCard,
  PlacePin,
  Sector,
  SimplePage,
} from "@cendol/api-client";
import { optionLabel } from "@cendol/api-client";
import { MapView, type MapPin as MapPinData, type MapPoint } from "@cendol/map";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  LocateFixed,
  Plus,
  X,
} from "lucide-react";
import Link from "@/components/site/link";
import { useLang, useT, useTitleCase } from "@/i18n/client";
import { useRouter } from "@/i18n/navigation";
import { plural } from "@/i18n/translate";
import {
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import {
  businessHref,
  pageAddress,
  placeQuery,
  SORTS,
  type ListSection,
  type PlaceFilters,
  type PlaceSort,
} from "@/lib/place-links";
import { IconRow } from "../design/icon-row";
import { BusinessFolders } from "./business-folders";
import { PlaceCardItem, SectorIcon } from "./place-bits";
import { PlaceSearch, QuickPicks } from "./place-search";
import { toneFor } from "../news/category-tone";

const API = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1"
).replace(/\/$/, "");

interface ExplorerProps {
  /** which list this is: it decides the addresses, the category buttons and whether the map is beside the list */
  section: ListSection;
  sectors: Sector[];
  /** the quick-pick buttons under the search box (archived Places only) */
  quickPicks: Sector[];
  areas: AreaGroup[];
  sector: Sector | null;
  filters: PlaceFilters;
  page: SimplePage<PlaceCard> | null;
  pins: PlacePin[];
  /** paid spots for this page (labelled Sponsored), drawn in their own box above the list, never inside it */
  sponsored?: ReactNode;
}

/**
 * One list design for every list of businesses and sights. Under Map the list and the map sit side by side
 * (map on top on a phone); under Businesses there is only the list, because readers came for the business. Filters live in the address (shareable); "Near me" stays in this browser only.
 */
export function PlacesExplorer({
  section,
  sectors,
  quickPicks,
  areas,
  sector,
  filters: serverFilters,
  page,
  pins,
  sponsored,
}: ExplorerProps) {
  const router = useRouter();
  const t = useT();
  const tc = useTitleCase();
  const lang = useLang();
  const [pending, startTransition] = useTransition();
  // controls show the new choice at once while the page loads the matching places
  const [filters, setOptimisticFilters] = useOptimistic(serverFilters);
  const rootRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState(filters.q ?? "");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [me, setMe] = useState<MapPoint | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [nearPageNo, setNearPageNo] = useState(1);
  const [near, setNear] = useState<{
    key: string;
    data: SimplePage<PlaceCard> | null;
  } | null>(null);
  const nearKey = me
    ? placeQuery(
        { ...filters, sort: "distance", page: nearPageNo },
        {
          lat: me.latitude.toFixed(5),
          lng: me.longitude.toFixed(5),
          per_page: 20,
        },
      )
    : null;

  // "near me": the list comes straight from the API in this browser, sorted by distance
  useEffect(() => {
    if (!nearKey) return;
    const controller = new AbortController();
    fetch(`${API}/public/places?${nearKey}`, {
      headers: { Accept: "application/json", "X-Locale": lang },
      signal: controller.signal,
    })
      .then((r) => (r.ok ? (r.json() as Promise<SimplePage<PlaceCard>>) : null))
      .then((data) => setNear({ key: nearKey, data }))
      .catch(() => {
        if (!controller.signal.aborted) setNear({ key: nearKey, data: null });
      });
    return () => controller.abort();
  }, [nearKey, lang]);

  const nearLoading = nearKey !== null && near?.key !== nearKey;
  const list = me ? (near?.data ?? null) : page;
  const listLoading = pending || nearLoading;

  const mapPins = useMemo<MapPinData[]>(
    () =>
      pins.map((p) => ({
        id: p.id,
        latitude: p.latitude,
        longitude: p.longitude,
        label: p.name,
        tone: p.color,
      })),
    [pins],
  );
  const selectedCard = list?.data.find((c) => c.id === selectedId) ?? null;
  const selectedPin = pins.find((p) => p.id === selectedId) ?? null;

  function go(next: Partial<PlaceFilters>) {
    const merged: PlaceFilters = { ...filters, page: 1, ...next };
    setSelectedId(null);
    setNearPageNo(1);
    startTransition(() => {
      setOptimisticFilters(merged);
      router.replace(pageAddress(section, merged), { scroll: false });
    });
  }

  const withMap = section !== "business";
  // main categories as the chips; a main category (or one of its sub-categories) also shows its sub-categories.
  // Businesses leave out sights, and Sights shows only its own kinds (museums, parks).
  const mains = sectors.filter((s) => (section === "sights" ? s.is_sight && s.parent : !s.parent && !(section === "business" && s.is_sight)));
  const mainSlug = sector ? (section === "sights" ? sector.slug : (sector.parent ?? sector.slug)) : null;
  const mainName = mains.find((s) => s.slug === mainSlug)?.name ?? "";
  const subs = mainSlug && section !== "sights" ? sectors.filter((s) => s.parent === mainSlug && !(section === "business" && s.is_sight)) : [];

  function nearMe() {
    if (me) {
      setMe(null);
      return;
    }
    if (!("geolocation" in navigator)) {
      setLocationError(t("This browser can't share your location."));
      return;
    }
    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setNearPageNo(1);
        setMe({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
      },
      () => {
        setLocating(false);
        setLocationError(
          t(
            "We couldn't get your location. Check that location is allowed for this site, then try again.",
          ),
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  function choose(id: string) {
    setSelectedId(id);
    rootRef.current
      ?.querySelector(`[id="place-${id}"]`)
      ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  const currentPage = me ? nearPageNo : (filters.page ?? 1);
  const lastPage = list?.meta.last_page ?? 1;
  const toPage = (n: number) => (me ? setNearPageNo(n) : go({ page: n }));
  const detailFields = (sector?.fields ?? []).filter((f) => f.filterable);
  const activeCount = [
    filters.area,
    filters.open_now,
    ...Object.values(filters.details ?? {}),
  ].filter(Boolean).length;

  return (
    <div ref={rootRef} className="places-explorer flex flex-col gap-4">
      {/* "What are you looking for?": full width, so the quick picks fit 4 or 5 to a row on a computer */}
      <div className="places-finder flex flex-col gap-4">
        <div className="lg:max-w-2xl">
          <PlaceSearch
            value={query}
            onChange={setQuery}
            onSearch={(q) => go({ q: q || undefined })}
            pending={pending}
          />
        </div>
        {section === "places" && !sector && !filters.q ? <QuickPicks picks={quickPicks} /> : null}
      </div>
      <div className={`places-columns flex flex-col gap-4 ${withMap ? "lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start lg:gap-6" : ""}`}>
        {/* map first on phones, beside the list on bigger screens */}
        {withMap ? (
        <div className="places-map-column order-first lg:sticky lg:top-4 lg:order-last">
          <MapView
            loadingLabel={t("Loading map…")}
            label={
              sector
                ? t("Map of {sector} places", {
                    sector: sector.name.toLowerCase(),
                  })
                : t("Map of places in Melaka")
            }
            pins={mapPins}
            cluster
            fitToPins
            selectedId={selectedId}
            onSelect={choose}
            userLocation={me}
            focus={me ? { ...me, zoom: 15 } : null}
            className="places-map h-[42vh] min-h-64 rounded-card border border-santan-200 lg:h-[calc(100dvh-8rem)] dark:border-santan-800"
          />
          <p className="places-map-note mt-1.5 text-xs text-santan-500">
            {plural(
              t,
              pins.length,
              "{count} place on the map. Tap a pin to see the place.",
              "{count} places on the map. Tap a pin to see the place.",
            )}
          </p>
        </div>
        ) : null}

        <div className="places-list-column flex min-w-0 flex-col gap-4">
          {section === "business" ? (
            <IconRow
              label={t("Categories")}
              items={[{ slug: undefined, name: tc(t("All")), icon: "store" }, ...mains].map((s) => ({
                key: s.slug ?? "all",
                href: pageAddress(section, { sector: s.slug, q: filters.q, area: filters.area, open_now: filters.open_now }),
                label: s.name,
                icon: <SectorIcon icon={s.icon} />,
                active: (s.slug ?? null) === mainSlug,
              }))}
            />
          ) : (
            <nav
              className="sector-chips no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
              aria-label={t("Categories")}
            >
              <SectorLink
                href={pageAddress(section, {
                  q: filters.q,
                  area: filters.area,
                  open_now: filters.open_now,
                })}
                active={!sector}
                label={tc(t("All"))}
                icon="store"
              />
              {mains.map((s) => (
                <SectorLink
                  key={s.slug}
                  href={pageAddress(section, {
                    sector: s.slug,
                    q: filters.q,
                    area: filters.area,
                    open_now: filters.open_now,
                  })}
                  active={mainSlug === s.slug}
                  label={s.name}
                  icon={s.icon}
                  tone={s.color}
                />
              ))}
            </nav>
          )}

          {subs.length ? (
            <nav
              className="sub-category-chips no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
              aria-label={t("More specific")}
            >
              {subs.map((s) => (
                <Link
                  key={s.slug}
                  href={pageAddress(section, {
                    sector:
                      sector?.slug === s.slug
                        ? (mainSlug ?? undefined)
                        : s.slug,
                    q: filters.q,
                    area: filters.area,
                    open_now: filters.open_now,
                  })}
                  scroll={false}
                  aria-current={sector?.slug === s.slug ? "page" : undefined}
                  className={[
                    "sub-category-link inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm whitespace-nowrap",
                    sector?.slug === s.slug
                      ? "is-active border-gula-900 bg-gula-900 font-bold text-coconut dark:border-marigold-400 dark:bg-marigold-400 dark:text-gula-900"
                      : "border-santan-300 hover:bg-santan-100 dark:border-santan-700 dark:hover:bg-santan-800",
                  ].join(" ")}
                >
                  <SectorIcon icon={s.icon} className="size-3.5" />
                  {s.name}
                  {sector?.slug === s.slug ? (
                    <X
                      className="size-3.5"
                      aria-label={t("Show all of {sector}", {
                        sector: mainName,
                      })}
                    />
                  ) : null}
                </Link>
              ))}
            </nav>
          ) : null}

          <fieldset
            className="places-filters flex flex-wrap items-center gap-2"
            disabled={pending}
          >
            <legend className="sr-only">{t("Filters")}</legend>
            <button
              type="button"
              onClick={nearMe}
              aria-pressed={Boolean(me)}
              className={`filter-near-me inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-bold ${me ? "border-pandan-600 bg-pandan-600 text-white" : "border-santan-300 hover:bg-santan-100 dark:border-santan-700 dark:hover:bg-santan-800"}`}
            >
              {locating ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <LocateFixed className="size-4" aria-hidden />
              )}
              {me ? tc(t("Near me ✓")) : tc(t("Near me"))}
            </button>
            <label
              className={`filter-open-now inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border px-3 text-sm font-bold ${filters.open_now ? "border-pandan-600 bg-pandan-50 text-pandan-800 dark:bg-pandan-950 dark:text-pandan-100" : "border-santan-300 dark:border-santan-700"}`}
            >
              <input
                type="checkbox"
                className="size-4 accent-pandan-600"
                checked={Boolean(filters.open_now)}
                onChange={(e) => go({ open_now: e.target.checked })}
              />
              {tc(t("Open now"))}
            </label>
            <label htmlFor="places-area" className="sr-only">
              {t("Area")}
            </label>
            <select
              id="places-area"
              value={filters.area ?? ""}
              onChange={(e) => go({ area: e.target.value || undefined })}
              className="filter-select h-9 max-w-44 rounded-full border border-santan-300 bg-white px-3 text-sm font-semibold dark:border-santan-700 dark:bg-santan-950"
            >
              <option value="">{t("All of Melaka")}</option>
              {areas.map((d) => (
                <optgroup key={d.slug} label={d.name}>
                  <option value={d.slug}>
                    {t("All of {area}", { area: d.name })}
                  </option>
                  {d.children.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            {detailFields.map((field) =>
              field.type === "boolean" ? (
                <label
                  key={field.key}
                  className={`filter-detail inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border px-3 text-sm font-bold ${filters.details?.[field.key] ? "border-pandan-600 bg-pandan-50 text-pandan-800 dark:bg-pandan-950 dark:text-pandan-100" : "border-santan-300 dark:border-santan-700"}`}
                >
                  <input
                    type="checkbox"
                    className="size-4 accent-pandan-600"
                    checked={filters.details?.[field.key] === "1"}
                    onChange={(e) =>
                      go({
                        details: {
                          ...filters.details,
                          [field.key]: e.target.checked ? "1" : "",
                        },
                      })
                    }
                  />
                  {field.label}
                </label>
              ) : (
                <span key={field.key} className="filter-detail inline-flex">
                  <label htmlFor={`filter-${field.key}`} className="sr-only">
                    {field.label}
                  </label>
                  <select
                    id={`filter-${field.key}`}
                    value={filters.details?.[field.key] ?? ""}
                    onChange={(e) =>
                      go({
                        details: {
                          ...filters.details,
                          [field.key]: e.target.value,
                        },
                      })
                    }
                    className="filter-select h-9 max-w-44 rounded-full border border-santan-300 bg-white px-3 text-sm font-semibold dark:border-santan-700 dark:bg-santan-950"
                  >
                    <option value="">
                      {t("{field}: any", { field: field.label })}
                    </option>
                    {(field.options ?? []).map((o) => (
                      <option key={o} value={o}>
                        {optionLabel(field, o)}
                      </option>
                    ))}
                  </select>
                </span>
              ),
            )}
            {activeCount ? (
              <button
                type="button"
                onClick={() =>
                  go({ area: undefined, open_now: false, details: {} })
                }
                className="filter-clear inline-flex h-9 items-center gap-1 rounded-full px-2 text-sm font-semibold text-santan-600 hover:underline dark:text-santan-300"
              >
                <X className="size-4" aria-hidden />
                {tc(t("Clear filters"))}
              </button>
            ) : null}
          </fieldset>
          {locationError ? (
            <p
              className="places-location-error rounded-xl bg-red-50 px-4 py-2 text-sm text-red-800 dark:bg-red-950 dark:text-red-200"
              role="alert"
            >
              {locationError}
            </p>
          ) : null}

          {sponsored ? (
            <div className="places-sponsored flex flex-col gap-3 empty:hidden">
              {sponsored}
            </div>
          ) : null}

          <div className="places-list-head flex items-center justify-between gap-3">
            <p
              className="text-sm text-santan-600 dark:text-santan-300"
              aria-live="polite"
            >
              {listLoading
                ? t("Looking…")
                : list
                  ? me
                    ? plural(
                        t,
                        list.meta.total,
                        "{count} result, nearest first",
                        "{count} results, nearest first",
                      )
                    : plural(
                        t,
                        list.meta.total,
                        "{count} result",
                        "{count} results",
                      )
                  : ""}
            </p>
            {me ? null : (
              <span className="inline-flex">
                <label htmlFor="places-sort" className="sr-only">
                  {t("Sort")}
                </label>
                <select
                  id="places-sort"
                  value={filters.sort ?? "recommended"}
                  onChange={(e) => go({ sort: e.target.value as PlaceSort })}
                  className="filter-select h-9 rounded-full border border-santan-300 bg-white px-3 text-sm font-semibold dark:border-santan-700 dark:bg-santan-950"
                >
                  {SORTS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {t(s.label)}
                    </option>
                  ))}
                </select>
              </span>
            )}
          </div>

          <div
            className={`places-list flex flex-col gap-3 transition-opacity ${listLoading ? "opacity-60" : ""}`}
            aria-busy={listLoading}
          >
            {!list && !listLoading ? (
              <p className="places-list-error rounded-card bg-marigold-50 p-5 text-sm dark:bg-gula-900">
                {t("We couldn't load this list. Please try again in a minute.")}
              </p>
            ) : list && list.data.length === 0 ? (
              <div className="places-list-empty flex flex-col items-start gap-3 rounded-card bg-santan-100 p-6 text-santan-600 dark:bg-santan-900 dark:text-santan-300">
                <p>{section === "sights" && !activeCount && !filters.q ? t("No sights here yet.") : t("Nothing matches these filters yet.")}</p>
                <Link
                  href="/business/add"
                  className="font-bold text-pandan-700 underline underline-offset-4 dark:text-pandan-300"
                >
                  {t("Know one? Add it for free")}
                </Link>
              </div>
            ) : section === "business" ? (
              <BusinessFolders as="h2" cards={list?.data ?? []} mixColours={Boolean(sector)} />
            ) : (
              list?.data.map((card) => (
                <div
                  key={card.id}
                  onMouseEnter={() => setSelectedId(card.id)}
                  className="places-list-item min-w-0"
                >
                  <PlaceCardItem
                    card={card}
                    selected={card.id === selectedId}
                  />
                </div>
              ))
            )}
          </div>

          {lastPage > 1 ? (
            <nav
              className="places-pager flex items-center justify-between gap-4 border-t border-santan-200 pt-4 dark:border-santan-800"
              aria-label={t("More results")}
            >
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => toPage(currentPage - 1)}
                className="pager-link inline-flex h-10 items-center gap-1 rounded-full border border-santan-300 px-4 text-sm font-semibold hover:bg-santan-100 disabled:invisible dark:border-santan-700 dark:hover:bg-santan-800"
              >
                <ChevronLeft className="size-4" aria-hidden />
                {tc(t("Previous"))}
              </button>
              <span className="text-sm text-santan-500 tabular-nums">
                {t("Page {page} of {pages}", {
                  page: currentPage,
                  pages: lastPage,
                })}
              </span>
              <button
                type="button"
                disabled={currentPage >= lastPage}
                onClick={() => toPage(currentPage + 1)}
                className="pager-link inline-flex h-10 items-center gap-1 rounded-full border border-santan-300 px-4 text-sm font-semibold hover:bg-santan-100 disabled:invisible dark:border-santan-700 dark:hover:bg-santan-800"
              >
                {tc(t("Next"))}
                <ChevronRight className="size-4" aria-hidden />
              </button>
            </nav>
          ) : null}

          <Link
            href="/business/add"
            className="places-add-link inline-flex items-center gap-1.5 self-start text-sm font-bold text-pandan-700 hover:underline dark:text-pandan-300"
          >
            <Plus className="size-4" aria-hidden />
            {tc(t("Add a business or sight"))}
          </Link>
        </div>

        {/* phone: the chosen pin slides up as a card above the tab bar */}
        {selectedPin ? (
          <div
            className="place-sheet fixed inset-x-3 bottom-20 z-30 lg:hidden"
            role="dialog"
            aria-label={selectedPin.name}
          >
            <div className="relative">
              {selectedCard ? (
                <PlaceCardItem card={selectedCard} selected compact />
              ) : (
                <div className="rounded-card border border-pandan-500 bg-white p-4 shadow-lg dark:bg-santan-900">
                  <p className="font-display text-lg font-black">
                    {selectedPin.name}
                  </p>
                  <Link
                    href={businessHref(selectedPin.slug)}
                    className="text-sm font-bold text-pandan-700 underline dark:text-pandan-300"
                  >
                    {tc(t("See details"))}
                  </Link>
                </div>
              )}
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="place-sheet-close absolute -top-3 -right-1 z-10 inline-flex size-8 items-center justify-center rounded-full bg-gula-900 text-coconut shadow"
                aria-label={t("Close")}
                title={t("Close")}
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function SectorLink({
  href,
  active,
  label,
  icon,
  tone,
}: {
  href: string;
  active: boolean;
  label: string;
  icon: string;
  tone?: Sector["color"];
}) {
  const colors = toneFor(tone ?? "pandan");
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "page" : undefined}
      className={[
        "sector-chip-link inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-bold whitespace-nowrap",
        active
          ? "is-active bg-gula-900 text-coconut dark:bg-marigold-400 dark:text-gula-900"
          : `${colors.chip} hover:opacity-80`,
      ].join(" ")}
    >
      <SectorIcon icon={icon} className="size-4" />
      {label}
    </Link>
  );
}
