"use client";

import type { AlertPin, PlaceDetail, PlacePin, Sector } from "@cendol/api-client";
import { MapView, type MapPoint } from "@cendol/map";
import { Layers, Loader2, LocateFixed, MapPin, X } from "lucide-react";
import Link from "@/components/site/link";
import { useEffect, useMemo, useState } from "react";
import { alertHref } from "@/lib/alert-links";
import { placeHref, ratingText } from "@/lib/place-links";
import { useLang, useT, useTitleCase } from "@/i18n/client";
import { plural } from "@/i18n/translate";
import { IncidentIcon, SeverityBadge } from "../civic/alert-bits";
import { toneFor } from "../news/category-tone";
import { OpenNowLine, SectorChip, SectorIcon, Stars } from "./place-bits";

const API = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1").replace(/\/$/, "");

const ALERT_PREFIX = "alert:";

/** The full-screen Peta Melaka map: every place, sector layers, active alerts, "near me" and a card for the chosen pin. */
export function MapExplorer({ sectors, pins, alerts = [] }: { sectors: Sector[]; pins: PlacePin[]; alerts?: AlertPin[] }) {
  const t = useT();
  const tc = useTitleCase();
  const lang = useLang();
  const [showAlerts, setShowAlerts] = useState(true);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<PlaceDetail | null>(null);
  const [me, setMe] = useState<MapPoint | null>(null);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [layersOpen, setLayersOpen] = useState(false);

  // the layers are main categories; a sub-category's pins (Bakery) follow their main one (Food & drink)
  const visible = useMemo(() => {
    const mainOf = (slug: string) => sectors.find((s) => s.slug === slug)?.parent ?? slug;
    return pins.filter((p) => !hidden.has(mainOf(p.sector ?? "")));
  }, [pins, hidden, sectors]);
  const mapPins = useMemo(
    () => [
      ...visible.map((p) => ({ id: p.id, latitude: p.latitude, longitude: p.longitude, label: p.name, tone: p.color })),
      ...(showAlerts ? alerts.map((a) => ({ id: ALERT_PREFIX + a.ref, latitude: a.latitude, longitude: a.longitude, label: t("Alert: {title}", { title: a.title }), tone: a.color ?? ("satay" as const) })) : []),
    ],
    [visible, alerts, showAlerts, t],
  );
  const selected = pins.find((p) => p.id === selectedId) ?? null;
  const selectedAlert = selectedId?.startsWith(ALERT_PREFIX) ? (alerts.find((a) => ALERT_PREFIX + a.ref === selectedId) ?? null) : null;

  // a little more about the chosen place (address, open now)
  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    fetch(`${API}/public/places/${encodeURIComponent(selected.slug)}`, { headers: { Accept: "application/json", "X-Locale": lang }, signal: controller.signal })
      .then((r) => (r.ok ? (r.json() as Promise<{ data: PlaceDetail }>) : null))
      .then((r) => setDetail(r?.data ?? null))
      .catch(() => undefined);
    return () => controller.abort();
  }, [selected, lang]);

  function toggle(slug: string) {
    setHidden((current) => {
      const next = new Set(current);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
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

  return (
    <div className="map-explorer relative h-[calc(100dvh-7.5rem)] min-h-96 md:h-[calc(100dvh-9rem)]">
      <MapView
        loadingLabel={t("Loading map…")}
        label={t("Map of places in Melaka")}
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

      {/* controls float over the map */}
      <div className="map-controls pointer-events-none absolute inset-x-3 top-3 z-[500] flex flex-col items-end gap-2 sm:items-start">
        <div className="pointer-events-auto flex flex-wrap justify-end gap-2 sm:justify-start sm:pl-12">
          <button
            type="button"
            onClick={nearMe}
            title={t("Show where I am")}
            className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-bold shadow-md ${me ? "bg-pandan-600 text-white" : "bg-white text-gula-900 hover:bg-santan-100 dark:bg-santan-900 dark:text-coconut"}`}
          >
            {locating ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <LocateFixed className="size-4" aria-hidden />}
            {tc(t("Near me"))}
          </button>
          <button
            type="button"
            onClick={() => setLayersOpen((v) => !v)}
            aria-expanded={layersOpen}
            aria-controls="map-layers"
            title={t("Choose what the map shows")}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-bold text-gula-900 shadow-md hover:bg-santan-100 dark:bg-santan-900 dark:text-coconut"
          >
            <Layers className="size-4" aria-hidden />
            {tc(t("Layers"))}
          </button>
          <Link href="/places" className="inline-flex h-10 items-center gap-1.5 rounded-full bg-gula-900 px-4 text-sm font-bold text-coconut shadow-md hover:bg-gula-800 dark:bg-marigold-400 dark:text-gula-900">
            {tc(t("List view"))}
          </Link>
        </div>
        {layersOpen ? (
          <div id="map-layers" className="map-layers pointer-events-auto w-64 rounded-card bg-white p-4 shadow-lg sm:ml-12 dark:bg-santan-900">
            <p className="mb-2 text-sm font-black">{tc(t("Places"))}</p>
            <ul className="flex flex-col gap-1.5">
              {sectors.filter((s) => !s.parent).map((s) => (
                <li key={s.slug}>
                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input type="checkbox" checked={!hidden.has(s.slug)} onChange={() => toggle(s.slug)} className="size-4 accent-pandan-600" />
                    <span className={`inline-flex size-6 items-center justify-center rounded-full ${toneFor(s.color).chip}`}>
                      <SectorIcon icon={s.icon} className="size-3.5" />
                    </span>
                    {s.name}
                  </label>
                </li>
              ))}
            </ul>
            <p className="mt-3 mb-1 text-sm font-black">{tc(t("Community reports"))}</p>
            <label className="map-layer-alerts flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" checked={showAlerts} onChange={(e) => setShowAlerts(e.target.checked)} className="size-4 accent-pandan-600" />
              <span className="inline-flex size-6 items-center justify-center rounded-full bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200">
                <IncidentIcon icon="siren" className="size-3.5" />
              </span>
              {tc(t("Active alerts ({count})", { count: alerts.length }))}
            </label>
          </div>
        ) : null}
        {notice ? (
          <p className="pointer-events-auto rounded-xl bg-red-50 px-4 py-2 text-sm text-red-800 shadow sm:ml-12 dark:bg-red-950 dark:text-red-200" role="alert">
            {notice}
          </p>
        ) : null}
      </div>

      <p className="map-count absolute bottom-3 left-3 z-[500] rounded-full bg-white/90 px-3 py-1 text-xs font-semibold shadow dark:bg-santan-900/90">
        {plural(t, visible.length, "{count} place", "{count} places")}
        {showAlerts && alerts.length ? ` · ${plural(t, alerts.length, "{count} alert", "{count} alerts")}` : ""}
      </p>

      {selectedAlert ? (
        <div className="map-alert-card absolute inset-x-3 bottom-12 z-[600] sm:right-auto sm:bottom-10 sm:left-3 sm:w-96" role="dialog" aria-label={selectedAlert.title}>
          <div className="relative flex flex-col gap-2 rounded-card bg-white p-4 shadow-xl dark:bg-santan-900">
            <button type="button" onClick={() => setSelectedId(null)} className="absolute top-2 right-2 inline-flex size-8 items-center justify-center rounded-full hover:bg-santan-100 dark:hover:bg-santan-800" aria-label={t("Close")} title={t("Close")}>
              <X className="size-4" aria-hidden />
            </button>
            <div className="flex flex-wrap items-center gap-1.5 pr-8">
              <span className="inline-flex h-6 items-center gap-1 rounded-full bg-red-50 px-2 text-xs font-bold text-red-800 dark:bg-red-950 dark:text-red-200">
                <IncidentIcon icon={selectedAlert.icon} className="size-3.5" />
                {tc(t("Active alert"))}
              </span>
              <SeverityBadge severity={selectedAlert.severity} />
            </div>
            <p className="pr-8 font-display text-lg leading-snug font-black text-gula-900 dark:text-coconut">{selectedAlert.title}</p>
            <Link href={alertHref(selectedAlert.ref)} className="mt-1 inline-flex h-10 items-center justify-center rounded-full bg-gula-900 px-4 text-sm font-bold text-coconut hover:bg-gula-800 dark:bg-marigold-400 dark:text-gula-900">
              {tc(t("Open this alert"))}
            </Link>
          </div>
        </div>
      ) : null}

      {selected ? (
        <div className="map-place-card absolute inset-x-3 bottom-12 z-[600] sm:right-auto sm:bottom-10 sm:left-3 sm:w-96" role="dialog" aria-label={selected.name}>
          <div className="relative flex flex-col gap-2 rounded-card bg-white p-4 shadow-xl dark:bg-santan-900">
            <button type="button" onClick={() => setSelectedId(null)} className="absolute top-2 right-2 inline-flex size-8 items-center justify-center rounded-full hover:bg-santan-100 dark:hover:bg-santan-800" aria-label={t("Close")} title={t("Close")}>
              <X className="size-4" aria-hidden />
            </button>
            {detail?.sector ? <SectorChip sector={detail.sector} /> : null}
            <p className="pr-8 font-display text-lg leading-snug font-black text-gula-900 dark:text-coconut">{selected.name}</p>
            <p className="flex items-center gap-2 text-sm">
              {detail?.rating_count ? <Stars value={detail.rating_avg} /> : null}
              <span>{detail ? ratingText(t, detail.rating_avg, detail.rating_count) : "…"}</span>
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
            <Link href={placeHref(selected.sector, selected.slug)} className="mt-1 inline-flex h-10 items-center justify-center rounded-full bg-gula-900 px-4 text-sm font-bold text-coconut hover:bg-gula-800 dark:bg-marigold-400 dark:text-gula-900">
              {tc(t("Open this place"))}
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
