"use client";

import Link from "@/components/site/link";
import { useT, useTitleCase } from "@/i18n/client";
import { ctaHref, ctaText } from "@/lib/event-links";
import type { EventCta, EventDetail } from "@cendol/api-client";
import { ArrowRight, CalendarPlus, ExternalLink } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";

const API = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");

function count(id: string, what: "view" | "click") {
  if (API && typeof navigator !== "undefined" && "sendBeacon" in navigator) navigator.sendBeacon(`${API}/public/events/${encodeURIComponent(id)}/${what}`);
}

/** Counts one reader per visit to the page, for the organiser's numbers. */
export function EventViewCounter({ id }: { id: string }) {
  useEffect(() => {
    const key = `cs-event-seen-${id}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // private mode: count anyway
    }
    count(id, "view");
  }, [id]);
  return null;
}

/** The big button: tickets, sign-up form, official site, or the organiser's page here. Counts the tap. */
export function EventCtaButton({ id, cta, size = "lg", className = "" }: { id: string; cta: EventCta; size?: "lg" | "md"; className?: string }) {
  const t = useT();
  const tc = useTitleCase();
  const { href, external } = ctaHref(cta);
  const classes = `event-cta inline-flex items-center justify-center gap-2 rounded-full bg-gula-600 font-black text-white shadow-lg shadow-gula-600/30 transition hover:-translate-y-0.5 hover:bg-gula-700 focus-visible:outline-4 focus-visible:outline-marigold-400 ${size === "lg" ? "h-14 px-7 text-lg" : "h-11 px-5"} ${className}`;
  const label = tc(ctaText(t, cta.label));
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" onClick={() => count(id, "click")} className={classes}>
        {label}
        <ExternalLink className="size-5" aria-hidden />
        <span className="sr-only">{t("(opens the organiser's website)")}</span>
      </a>
    );
  }
  return (
    <Link href={href} onClick={() => count(id, "click")} className={classes}>
      {label}
      <ArrowRight className="size-5" aria-hidden />
    </Link>
  );
}

const subscribeClock = (tick: () => void) => {
  const timer = window.setInterval(tick, 1000);
  return () => window.clearInterval(timer);
};
const clockNow = () => Math.floor(Date.now() / 1000);
const noClock = () => 0;

/** Days, hours, minutes and seconds until it starts. Hidden once it has started, and on the server. */
export function Countdown({ startsAt }: { startsAt: string }) {
  const t = useT();
  const now = useSyncExternalStore(subscribeClock, clockNow, noClock);
  const left = Math.floor(Date.parse(startsAt) / 1000) - now;
  if (!now || left <= 0) return null;
  const parts = [
    { value: Math.floor(left / 86400), label: t("days") },
    { value: Math.floor((left % 86400) / 3600), label: t("hours") },
    { value: Math.floor((left % 3600) / 60), label: t("mins") },
    { value: left % 60, label: t("secs") },
  ];
  return (
    <div className="event-countdown flex flex-col gap-2" role="timer" aria-live="off">
      <p className="text-xs font-black tracking-widest text-santan-500 uppercase">{t("Starts in")}</p>
      <div className="grid grid-cols-4 gap-2">
        {parts.map((p) => (
          <span key={p.label} className="flex flex-col items-center rounded-xl bg-gula-900 py-2 text-coconut dark:bg-santan-800">
            <span className="font-display text-2xl leading-none font-black tabular-nums">{String(p.value).padStart(2, "0")}</span>
            <span className="text-[0.65rem] font-bold uppercase opacity-80">{p.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const dayStamp = (iso: string, addDays = 0) => {
  const d = new Date(new Date(iso).toLocaleString("en-US", { timeZone: "Asia/Kuala_Lumpur" }));
  d.setDate(d.getDate() + addDays);
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
};

/** Google Calendar, or a calendar file for Apple, Outlook and the rest. Both are made here; nothing is sent anywhere. */
export function AddToCalendar({ event, pageUrl }: { event: Pick<EventDetail, "title" | "excerpt" | "starts_at" | "ends_at" | "is_all_day" | "venue_name" | "address" | "slug">; pageUrl: string }) {
  const t = useT();
  const tc = useTitleCase();
  const [open, setOpen] = useState(false);
  if (!event.starts_at) return null;
  const start = event.starts_at;
  const end = event.ends_at ?? new Date(Date.parse(start) + 2 * 3600_000).toISOString();
  const dates = event.is_all_day ? `${dayStamp(start)}/${dayStamp(end, 1)}` : `${stamp(start)}/${stamp(end)}`;
  const where = [event.venue_name, event.address].filter(Boolean).join(", ");
  const details = [event.excerpt, pageUrl].filter(Boolean).join("\n\n");
  const google = `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: "TEMPLATE", text: event.title, dates, details, location: where })}`;
  const escape = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Cendol Satay//Events//EN",
    "BEGIN:VEVENT",
    `UID:${event.slug}@cendolsatay`,
    `DTSTAMP:${stamp(new Date().toISOString())}`,
    event.is_all_day ? `DTSTART;VALUE=DATE:${dayStamp(start)}` : `DTSTART:${stamp(start)}`,
    event.is_all_day ? `DTEND;VALUE=DATE:${dayStamp(end, 1)}` : `DTEND:${stamp(end)}`,
    `SUMMARY:${escape(event.title)}`,
    where ? `LOCATION:${escape(where)}` : "",
    `DESCRIPTION:${escape(details)}`,
    `URL:${pageUrl}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");
  const button = "inline-flex h-10 items-center justify-center gap-2 rounded-full border border-santan-300 px-4 text-sm font-bold hover:bg-santan-100 dark:border-santan-700 dark:hover:bg-santan-800";
  return (
    <div className="event-calendar flex flex-col gap-2">
      <button type="button" className={button} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <CalendarPlus className="size-4" aria-hidden />
        {tc(t("Add to calendar"))}
      </button>
      {open ? (
        <div className="grid grid-cols-2 gap-2">
          <a href={google} target="_blank" rel="noopener noreferrer" className={button}>
            Google
          </a>
          <a href={`data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`} download={`${event.slug}.ics`} className={button}>
            {t("Apple / Outlook")}
          </a>
        </div>
      ) : null}
    </div>
  );
}
