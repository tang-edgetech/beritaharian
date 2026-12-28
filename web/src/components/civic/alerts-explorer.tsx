"use client";

import type { AlertCard, AlertPin, AlertSummary, AreaGroup, IncidentType, SimplePage } from "@cendol/api-client";
import { MapView, type MapPin as MapPinData, type MapPoint } from "@cendol/map";
import { ChevronLeft, ChevronRight, Loader2, LocateFixed, X } from "lucide-react";
import Link from "@/components/site/link";
import { useRouter } from "@/i18n/navigation";
import { useLang, useT, useTitleCase } from "@/i18n/client";
import { plural } from "@/i18n/translate";
import { formatDay, melakaDay } from "@/lib/format";
import { useEffect, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import { alertHref, alertQuery, alertsAddress, type AlertFilters, type AlertStateFilter } from "@/lib/alert-links";
import { AlertCardItem } from "./alert-bits";
import { NearAlertsButton } from "./near-alerts-button";
import { AlertDays, AlertNumbers, AlertTypes, LeadAlert } from "./alert-board";

const API = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1").replace(/\/$/, "");

interface ExplorerProps {
  types: IncidentType[];
  areas: AreaGroup[];
  filters: AlertFilters;
  page: SimplePage<AlertCard> | null;
  pins: AlertPin[];
  summary: AlertSummary | null;
}

/**
 * The live board of verified alerts: the last seven days, the most serious alert, figures, the map and the rest of the
 * list. Filters live in the address (shareable);
 * "Near me" stays in this browser only, so the reader's location never ends up in a link.
 */
export function AlertsExplorer({ types, areas, filters: serverFilters, page, pins, summary }: ExplorerProps) {
  const router = useRouter();
  const t = useT();
  const tc = useTitleCase();
  const lang = useLang();
  const [pending, startTransition] = useTransition();
  const [filters, setOptimisticFilters] = useOptimistic(serverFilters);
  const rootRef = useRef<HTMLDivElement>(null);
  const [selectedRef, setSelectedRef] = useState<string | null>(null);
  const [me, setMe] = useState<MapPoint | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [nearPageNo, setNearPageNo] = useState(1);
  const [near, setNear] = useState<{ key: string; data: SimplePage<AlertCard> | null } | null>(null);
  const nearKey = me ? alertQuery({ ...filters, page: nearPageNo }, { lat: me.latitude.toFixed(5), lng: me.longitude.toFixed(5), sort: "distance", per_page: 20 }) : null;

  // "near me": the list comes straight from the API in this browser, nearest first
  useEffect(() => {
    if (!nearKey) return;
    const controller = new AbortController();
    fetch(`${API}/public/alerts?${nearKey}`, { headers: { Accept: "application/json", "X-Locale": lang }, signal: controller.signal })
      .then((r) => (r.ok ? (r.json() as Promise<SimplePage<AlertCard>>) : null))
      .then((data) => setNear({ key: nearKey, data }))
      .catch(() => {
        if (!controller.signal.aborted) setNear({ key: nearKey, data: null });
      });
    return () => controller.abort();
  }, [nearKey, lang]);

  const nearLoading = nearKey !== null && near?.key !== nearKey;
  const list = me ? (near?.data ?? null) : page;
  const listLoading = pending || nearLoading;

  // pins take their type's colour; resolved ones are greyed out
  const mapPins = useMemo<MapPinData[]>(
    () => pins.map((p) => ({ id: p.ref, latitude: p.latitude, longitude: p.longitude, label: p.state === "resolved" ? t("{title} (ended)", { title: p.title }) : p.title, tone: p.state === "resolved" ? "santan" : (p.color ?? "satay") })),
    [pins, t],
  );
  const selectedCard = list?.data.find((c) => c.ref === selectedRef) ?? null;
  const selectedPin = pins.find((p) => p.ref === selectedRef) ?? null;
  const day = filters.date ? formatDay(melakaDay(filters.date), lang) : null;
  const resolved = !day && filters.state === "resolved";
  const shownState = day ? null : (filters.state ?? "active");
  // the server sorts by how serious an alert is, so the first one leads; "near me" and resolved alerts are plain lists
  const lead = !me && !resolved && (filters.page ?? 1) === 1 ? (list?.data[0] ?? null) : null;
  const others = lead ? (list?.data.slice(1) ?? []) : (list?.data ?? []);

  function go(next: Partial<AlertFilters>) {
    const merged: AlertFilters = { ...filters, page: 1, ...next };
    setSelectedRef(null);
    setNearPageNo(1);
    startTransition(() => {
      setOptimisticFilters(merged);
      router.replace(alertsAddress(merged), { scroll: false });
    });
  }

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
        setMe({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      },
      () => {
        setLocating(false);
        setLocationError(t("We couldn't get your location. Check that location is allowed for this site, then try again."));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  function choose(ref: string) {
    setSelectedRef(ref);
    rootRef.current?.querySelector(`[data-alert="${CSS.escape(ref)}"]`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  const currentPage = me ? nearPageNo : (filters.page ?? 1);
  const lastPage = list?.meta.last_page ?? 1;
  const toPage = (n: number) => (me ? setNearPageNo(n) : go({ page: n }));
  const typeName = types.find((type) => type.slug === filters.type)?.name;
  const count = list?.meta.total ?? 0;
  const countText = day
    ? `${plural(t, count, "{count} alert", "{count} alerts")} · ${day}`
    : resolved
    ? plural(t, count, "{count} ended alert", "{count} ended alerts")
    : plural(t, count, "{count} active alert", "{count} active alerts");

  // said at the top of the board, where the most serious alert would be
  const nothing =
    !list && !listLoading ? (
      <p className="alerts-list-error rounded-card bg-marigold-50 p-5 text-sm dark:bg-gula-900">{t("We couldn't load alerts. Please try again in a minute.")}</p>
    ) : list && list.data.length === 0 ? (
      <div className="alerts-list-empty flex flex-col items-start gap-3 rounded-card bg-santan-100 p-6 text-santan-600 dark:bg-santan-900 dark:text-santan-300">
        <p>{day ? t("No alerts went up on {date}.", { date: day }) : resolved ? t("No ended alerts match these filters.") : t("No active alerts here right now. That's good news.")}</p>
        <Link href="/report" className="font-bold text-pandan-700 underline underline-offset-4 dark:text-pandan-300">
          {t("Seen something? Report it")}
        </Link>
      </div>
    ) : null;

  return (
    <div ref={rootRef} className="alerts-explorer flex flex-col gap-4">
      <div className="alert-tile flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-6">
        {summary ? (
          <div className="min-w-0 flex-1">
            <AlertDays days={summary.days} chosen={filters.date ?? (resolved ? null : "now")} onChoose={(date) => go({ date, state: "active" })} disabled={pending} />
          </div>
        ) : null}
        <div className="alerts-state-switch inline-flex self-start rounded-full lg:self-center bg-santan-200 p-1 dark:bg-santan-800" role="group" aria-label={t("Show alerts")}>
          {(["active", "resolved"] as AlertStateFilter[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => go({ state: s, date: undefined })}
              aria-pressed={shownState === s}
              className={`alerts-state-option inline-flex h-8 items-center rounded-full px-4 text-sm font-bold ${shownState === s ? "is-active bg-white text-gula-900 shadow dark:bg-santan-950 dark:text-coconut" : "text-santan-600 dark:text-santan-300"}`}
            >
              {s === "active" ? tc(t("Active")) : tc(t("Ended"))}
            </button>
          ))}
        </div>
      </div>

      {/* phone: the most serious alert, the figures, the map, then the rest; computer: the map stays beside them */}
      <div className="alerts-board grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_1fr] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          {lead ? <LeadAlert alert={lead} /> : nothing}
          {summary ? <AlertNumbers summary={summary} /> : null}
        </div>

        <div className="alerts-map-tile alert-tile flex min-w-0 flex-col gap-3 lg:sticky lg:top-32 lg:row-span-2">
          <MapView
            loadingLabel={t("Loading map…")}
            label={day ? t("Map of alerts from {date}", { date: day }) : resolved ? t("Map of ended alerts in Melaka") : t("Map of active alerts in Melaka")}
            pins={mapPins}
            cluster
            fitToPins
            selectedId={selectedRef}
            onSelect={choose}
            userLocation={me}
            focus={me ? { ...me, zoom: 14 } : null}
            className="alerts-map h-72 rounded-xl lg:h-[26rem]"
          />
          <AlertTypes types={types} filters={filters} counts={day || resolved ? null : (summary?.types ?? null)} />
          <fieldset className="alerts-filters flex flex-wrap items-center gap-2" disabled={pending}>
            <legend className="sr-only">{t("Filters")}</legend>
            <button
              type="button"
              onClick={nearMe}
              aria-pressed={Boolean(me)}
              title={me ? t("Stop sorting by distance") : t("Show the nearest alerts first")}
              className={`filter-near-me inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-bold ${me ? "is-on border-pandan-600 bg-pandan-600 text-white" : "border-santan-300 hover:bg-santan-100 dark:border-santan-700 dark:hover:bg-santan-800"}`}
            >
              {locating ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <LocateFixed className="size-4" aria-hidden />}
              {me ? `${tc(t("Near me"))} ✓` : tc(t("Near me"))}
            </button>
            <label className="filter-area inline-flex">
              <span className="sr-only">{t("Area")}</span>
              <select value={filters.area ?? ""} onChange={(e) => go({ area: e.target.value || undefined })} className="filter-select h-9 max-w-48 rounded-full border border-santan-300 bg-white px-3 text-sm font-semibold dark:border-santan-700 dark:bg-santan-950">
                <option value="">{tc(t("All of Melaka"))}</option>
                {areas.map((d) => (
                  <optgroup key={d.slug} label={d.name}>
                    <option value={d.slug}>{t("All of {area}", { area: d.name })}</option>
                    {d.children.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            {summary?.active ? <NearAlertsButton /> : null}
            {filters.area || filters.type ? (
              <button type="button" onClick={() => go({ area: undefined, type: undefined })} className="filter-clear inline-flex h-9 items-center gap-1 rounded-full px-2 text-sm font-semibold text-santan-600 hover:underline dark:text-santan-300">
                <X className="size-4" aria-hidden />
                {tc(t("Clear filters"))}
              </button>
            ) : null}
          </fieldset>
          {locationError ? (
            <p className="alerts-location-error rounded-xl bg-red-50 px-4 py-2 text-sm text-red-800 dark:bg-red-950 dark:text-red-200" role="alert">
              {locationError}
            </p>
          ) : null}
        </div>

        <div className="alerts-list-column flex min-w-0 flex-col gap-3">
          <p className={`alerts-count text-sm text-santan-600 dark:text-santan-300 ${lead && !others.length ? "sr-only" : ""}`} aria-live="polite">
            {listLoading
              ? t("Looking…")
              : list
                ? `${countText}${typeName ? ` · ${typeName}` : ""}${me ? `, ${t("nearest first")}` : ""}`
                : ""}
          </p>

          <div className={`alerts-list flex flex-col gap-3 transition-opacity ${listLoading ? "is-loading opacity-60" : ""}`} aria-busy={listLoading}>
            {others.map((card) => (
              <div key={card.ref} onMouseEnter={() => setSelectedRef(card.ref)} className="alerts-list-item">
                <AlertCardItem alert={card} selected={card.ref === selectedRef} />
              </div>
            ))}
          </div>

          {lastPage > 1 ? (
            <nav className="alerts-pager flex items-center justify-between gap-4 border-t border-santan-200 pt-4 dark:border-santan-800" aria-label={t("More alerts")}>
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
                {t("Page {page} of {pages}", { page: currentPage, pages: lastPage })}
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
        </div>
      </div>

      {/* phone: the chosen pin slides up as a card above the tab bar */}
      {selectedPin ? (
        <div className="alert-pin-sheet fixed inset-x-3 bottom-20 z-30 lg:hidden" role="dialog" aria-label={selectedPin.title}>
          <div className="relative">
            {selectedCard ? (
              <AlertCardItem alert={selectedCard} selected compact />
            ) : (
              <div className="rounded-card border border-pandan-500 bg-white p-4 shadow-lg dark:bg-santan-900">
                <p className="font-display text-lg font-black">{selectedPin.title}</p>
                <Link href={alertHref(selectedPin.ref)} className="text-sm font-bold text-pandan-700 underline dark:text-pandan-300">
                  {tc(t("Open this alert"))}
                </Link>
              </div>
            )}
            <button
              type="button"
              onClick={() => setSelectedRef(null)}
              className="alert-pin-sheet-close absolute -top-3 -right-1 z-10 inline-flex size-8 items-center justify-center rounded-full bg-gula-900 text-coconut shadow"
              aria-label={t("Close")}
              title={t("Close")}
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
