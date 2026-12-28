"use client";

import type { AlertPin, EventPin, PlaceDetail, PlacePin, Sector } from "@cendol/api-client";
import { MapView, type MapPin as MapPinData, type MapPoint } from "@cendol/map";
import { CalendarDays, Clock, Landmark, List, Loader2, LocateFixed, MapPin, Siren, SlidersHorizontal, Store, Ticket, type LucideIcon } from "lucide-react";
import Link from "@/components/site/link";
import { useEffect, useMemo, useState } from "react";
import { alertHref } from "@/lib/alert-links";
import { eventDateText, eventHref, priceText, whereText } from "@/lib/event-links";
import { businessHref, distanceText, ratingText } from "@/lib/place-links";
import { useLang, useT, useTitleCase } from "@/i18n/client";
import { plural } from "@/i18n/translate";
import { IncidentIcon, SeverityBadge } from "../civic/alert-bits";
import { KindChip, SoonBadge } from "../events/event-cards";
import { toneFor } from "../news/category-tone";
import { MapCard } from "./map-card";
import { OpenNowLine, SectorChip, SectorIcon, Stars } from "./place-bits";

const API = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1").replace(/\/$/, "");

const ALERT_PREFIX = "alert:";
const EVENT_PREFIX = "event:";

type Layer = "businesses" | "sights" | "events" | "alerts";

/** Metres between two points, close enough for "350 m away". */
function metres(a: MapPoint, b: MapPoint): number {
  const rad = Math.PI / 180;
  const x = (b.longitude - a.longitude) * rad * Math.cos(((a.latitude + b.latitude) / 2) * rad);
  const y = (b.latitude - a.latitude) * rad;
  return Math.round(Math.hypot(x, y) * 6_371_000);
}

const CONTROL = "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm sm:px-4 font-bold whitespace-nowrap shadow-md";
const PLAIN = "bg-white text-gula-900 hover:bg-santan-100 dark:bg-santan-900 dark:text-coconut dark:hover:bg-santan-800";

/** The full-screen map: businesses, sights, events and alerts as layers, "open now", "near me" and a card for the chosen pin. */
export function MapExplorer({ sectors, pins, alerts = [], events = [] }: { sectors: Sector[]; pins: PlacePin[]; alerts?: AlertPin[]; events?: EventPin[] }) {
  const t = useT();
  const tc = useTitleCase();
  const lang = useLang();
  const [off, setOff] = useState<Set<Layer>>(new Set());
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [openIds, setOpenIds] = useState<Set<string> | null>(null);
  const [openLoading, setOpenLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<PlaceDetail | null>(null);
  const [me, setMe] = useState<MapPoint | null>(null);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [kindsOpen, setKindsOpen] = useState(false);

  const sightSlugs = useMemo(() => new Set(sectors.filter((s) => s.is_sight).map((s) => s.slug)), [sectors]);

  // the kinds are main categories; a sub-category's pins (Bakery) follow their main one (Food & drink)
  const visible = useMemo(() => {
    const mainOf = (slug: string) => sectors.find((s) => s.slug === slug)?.parent ?? slug;
    return pins.filter((p) => !off.has(sightSlugs.has(p.sector ?? "") ? "sights" : "businesses") && !hidden.has(mainOf(p.sector ?? "")) && (!openIds || openIds.has(p.id)));
  }, [pins, off, hidden, openIds, sectors, sightSlugs]);
  const shownEvents = useMemo(() => (off.has("events") ? [] : events), [events, off]);
  const shownAlerts = useMemo(() => (off.has("alerts") ? [] : alerts), [alerts, off]);

  const mapPins = useMemo<MapPinData[]>(
    () => [
      ...visible.map((p) => ({ id: p.id, latitude: p.latitude, longitude: p.longitude, label: p.name, tone: p.color })),
      ...shownEvents.map((e) => ({ id: EVENT_PREFIX + e.id, latitude: e.latitude, longitude: e.longitude, label: t("Event: {title}", { title: e.title }), kind: "event" as const })),
      ...shownAlerts.map((a) => ({ id: ALERT_PREFIX + a.ref, latitude: a.latitude, longitude: a.longitude, label: t("Alert: {title}", { title: a.title }), kind: "alert" as const })),
    ],
    [visible, shownEvents, shownAlerts, t],
  );

  // a card only for a pin that is still on the map
  const selected = visible.find((p) => p.id === selectedId) ?? null;
  const selectedAlert = shownAlerts.find((a) => ALERT_PREFIX + a.ref === selectedId) ?? null;
  const selectedEvent = shownEvents.find((e) => EVENT_PREFIX + e.id === selectedId) ?? null;
  const selectedSlug = selected?.slug;

  // a little more about the chosen place (address, open now)
  useEffect(() => {
    if (!selectedSlug) return;
    const controller = new AbortController();
    fetch(`${API}/public/places/${encodeURIComponent(selectedSlug)}`, { headers: { Accept: "application/json", "X-Locale": lang }, signal: controller.signal })
      .then((r) => (r.ok ? (r.json() as Promise<{ data: PlaceDetail }>) : null))
      .then((r) => setDetail(r?.data ?? null))
      .catch(() => undefined);
    return () => controller.abort();
  }, [selectedSlug, lang]);

  const flip = <T,>(set: Set<T>, value: T) => {
    const next = new Set(set);
    if (!next.delete(value)) next.add(value);
    return next;
  };

  /** Asked fresh each time, since "open now" changes through the day. */
  async function toggleOpenNow() {
    if (openIds) {
      setOpenIds(null);
      return;
    }
    setOpenLoading(true);
    try {
      const response = await fetch(`${API}/public/places/pins?open_now=1`, { headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error(String(response.status));
      setOpenIds(new Set(((await response.json()) as { data: PlacePin[] }).data.map((p) => p.id)));
      setNotice(null);
    } catch {
      setNotice(t("We couldn't check what's open just now. Please try again in a minute."));
    } finally {
      setOpenLoading(false);
    }
  }

  function nearMe() {
    if (!("geolocation" in navigator)) {
      setNotice(t("This browser can't share your location."));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setNotice(null);
        setMe({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      },
      () => {
        setLocating(false);
        setNotice(t("We couldn't get your location. Check that location is allowed for this site."));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  const location = detail && selected && detail.slug === selected.slug ? (detail.locations.find((l) => l.id === selected.id) ?? detail.locations[0]) : null;
  const away = (point: MapPoint) => (me ? distanceText(t, metres(me, point)) : null);
  const close = () => setSelectedId(null);

  const sights = pins.filter((p) => sightSlugs.has(p.sector ?? "")).length;
  const layers: { key: Layer; label: string; icon: LucideIcon; count: number; on: string }[] = [
    { key: "businesses", label: t("Businesses"), icon: Store, count: pins.length - sights, on: "bg-marigold-400 text-gula-900" },
    { key: "sights", label: t("Sights"), icon: Landmark, count: sights, on: "bg-pandan-600 text-white" },
    { key: "events", label: t("Events"), icon: CalendarDays, count: events.length, on: "bg-violet-600 text-white" },
    { key: "alerts", label: t("Alerts"), icon: Siren, count: alerts.length, on: "bg-red-700 text-white" },
  ];
  const summary = [
    plural(t, visible.length, "{count} place", "{count} places"),
    shownEvents.length ? plural(t, shownEvents.length, "{count} event", "{count} events") : null,
    shownAlerts.length ? plural(t, shownAlerts.length, "{count} alert", "{count} alerts") : null,
  ];

  return (
    <div className="map-explorer map-fill relative">
      <MapView
        loadingLabel={t("Loading map…")}
        label={t("Map of Melaka")}
        clusterLabel={(count) => t("{count} here. Zoom in to see them.", { count })}
        pins={mapPins}
        cluster
        selectedId={selectedId}
        onSelect={(id) => {
          setDetail(null);
          setSelectedId(id);
        }}
        userLocation={me}
        focus={me ? { ...me, zoom: 15 } : null}
        className="size-full"
      />

      {/* controls float over the map; each row swipes sideways on a phone */}
      <div className="map-controls pointer-events-none absolute inset-x-0 top-3 z-[500] flex flex-col gap-2 [&>*]:pointer-events-auto">
        <div className="map-layer-row no-scrollbar flex gap-2 overflow-x-auto pr-3 pb-1 pl-14" role="group" aria-label={t("Choose what the map shows")}>
          {/* nothing to switch: no button (alerts always show, so "0" is news too) */}
          {layers.filter((l) => l.count || l.key === "alerts").map(({ key, label, icon: Icon, count, on }) => {
            const shown = !off.has(key);
            return (
              <button
                key={key}
                type="button"
                onClick={() => setOff((v) => flip(v, key))}
                aria-pressed={shown}
                title={shown ? t("Hide {layer}", { layer: label }) : t("Show {layer}", { layer: label })}
                className={`map-layer ${CONTROL} ${shown ? `is-on ${on}` : "bg-white text-santan-600 line-through decoration-2 hover:bg-santan-100 dark:bg-santan-900 dark:text-santan-300 dark:hover:bg-santan-800"}`}
              >
                <Icon className="size-4" aria-hidden />
                {tc(label)}
                <span className="tabular-nums opacity-80">{count}</span>
              </button>
            );
          })}
        </div>
        <div className="map-tool-row no-scrollbar flex gap-2 overflow-x-auto pr-3 pb-1 pl-14">
          <button type="button" onClick={nearMe} title={t("Show where I am")} className={`${CONTROL} ${me ? "bg-pandan-600 text-white" : PLAIN}`}>
            {locating ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <LocateFixed className="size-4" aria-hidden />}
            {tc(t("Near me"))}
          </button>
          <button type="button" onClick={toggleOpenNow} disabled={openLoading} aria-pressed={Boolean(openIds)} title={openIds ? t("Show closed places too") : t("Show only places open now")} className={`${CONTROL} ${openIds ? "bg-pandan-600 text-white" : PLAIN}`}>
            {openLoading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Clock className="size-4" aria-hidden />}
            {tc(t("Open now"))}
          </button>
          <button type="button" onClick={() => setKindsOpen((v) => !v)} aria-expanded={kindsOpen} aria-controls="map-kinds" title={t("Choose kinds of places")} className={`${CONTROL} ${PLAIN}`}>
            <SlidersHorizontal className="size-4" aria-hidden />
            {tc(t("Kinds"))}
            {hidden.size ? <span className="size-2 rounded-full bg-satay-500" aria-hidden /> : null}
          </button>
          <Link href="/map/list" className={`${CONTROL} ${PLAIN}`}>
            <List className="size-4" aria-hidden />
            {tc(t("List view"))}
          </Link>
        </div>
        {kindsOpen ? (
          <div id="map-kinds" className="map-kinds ml-14 max-h-[50dvh] w-64 overflow-y-auto rounded-card bg-white p-4 shadow-lg dark:bg-santan-900">
            <p className="mb-2 text-sm font-black">{tc(t("Kinds of places"))}</p>
            <ul className="flex flex-col gap-0.5">
              {sectors
                .filter((s) => !s.parent)
                .map((s) => (
                  <li key={s.slug}>
                    <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
                      <input type="checkbox" checked={!hidden.has(s.slug)} onChange={() => setHidden((v) => flip(v, s.slug))} className="size-4 accent-pandan-600" />
                      <span className={`inline-flex size-6 items-center justify-center rounded-full ${toneFor(s.color).chip}`}>
                        <SectorIcon icon={s.icon} className="size-3.5" />
                      </span>
                      {s.name}
                    </label>
                  </li>
                ))}
            </ul>
          </div>
        ) : null}
        {notice ? (
          <p className="mr-3 ml-14 self-start rounded-xl bg-red-50 px-4 py-2 text-sm text-red-800 shadow dark:bg-red-950 dark:text-red-200" role="alert">
            {notice}
          </p>
        ) : null}
      </div>

      <p className="map-count absolute bottom-3 left-3 z-[500] rounded-full bg-white/90 px-3 py-1 text-xs font-semibold shadow dark:bg-santan-900/90" aria-live="polite">
        {summary.filter(Boolean).join(" · ")}
      </p>

      {selectedAlert ? (
        <MapCard
          title={selectedAlert.title}
          href={alertHref(selectedAlert.ref)}
          action={tc(t("Open this alert"))}
          onClose={close}
          badges={
            <>
              <span className="inline-flex h-6 items-center gap-1 rounded-full bg-red-50 px-2 text-xs font-bold text-red-800 dark:bg-red-950 dark:text-red-200">
                <IncidentIcon icon={selectedAlert.icon} className="size-3.5" />
                {tc(t("Active alert"))}
              </span>
              <SeverityBadge severity={selectedAlert.severity} />
            </>
          }
        >
          {me ? <p className="text-sm font-semibold">{away(selectedAlert)}</p> : null}
        </MapCard>
      ) : null}

      {selectedEvent ? (
        <MapCard
          title={selectedEvent.title}
          href={eventHref(selectedEvent.slug)}
          action={tc(t("View event"))}
          onClose={close}
          badges={
            <>
              <KindChip kind={selectedEvent.kind} />
              <SoonBadge event={selectedEvent} />
            </>
          }
        >
          <p className="flex items-start gap-1.5 text-sm">
            <CalendarDays className="mt-0.5 size-4 shrink-0" aria-hidden />
            {selectedEvent.schedule_note ?? eventDateText(lang, selectedEvent)}
          </p>
          <p className="flex items-start gap-1.5 text-sm text-santan-600 dark:text-santan-300">
            <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
            {[whereText(selectedEvent), away(selectedEvent)].filter(Boolean).join(" · ")}
          </p>
          <p className="flex items-start gap-1.5 text-sm text-santan-600 dark:text-santan-300">
            <Ticket className="mt-0.5 size-4 shrink-0" aria-hidden />
            {priceText(t, selectedEvent.price_type, selectedEvent.price_text)}
          </p>
        </MapCard>
      ) : null}

      {selected ? (
        <MapCard
          title={selected.name}
          href={businessHref(selected.slug)}
          action={sightSlugs.has(selected.sector ?? "") ? tc(t("See this sight")) : tc(t("View business"))}
          onClose={close}
          badges={detail?.sector ? <SectorChip sector={detail.sector} /> : null}
        >
          <p className="flex flex-wrap items-center gap-2 text-sm">
            {detail?.rating_count ? <Stars value={detail.rating_avg} /> : null}
            <span>{[detail ? ratingText(t, detail.rating_avg, detail.rating_count) : "…", away(selected)].filter(Boolean).join(" · ")}</span>
          </p>
          {location ? (
            <>
              <OpenNowLine open={location.open_now} label={location.hours_today} />
              <p className="flex items-start gap-1 text-sm text-santan-600 dark:text-santan-300">
                <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                {location.address}
              </p>
            </>
          ) : null}
        </MapCard>
      ) : null}
    </div>
  );
}
