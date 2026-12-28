import type { EventCard, EventCta, EventCtaLabel, EventKind, EventPriceType } from "@cendol/api-client";
import type { Translate } from "@/i18n/translate";
import { businessHref } from "./place-links";

export type EventWhen = "upcoming" | "weekend" | "month" | "past";
/** date: one day ("2026-12-31"); it takes the place of `when` */
export type EventFilters = { date?: string; when?: EventWhen; kind?: EventKind; area?: string; q?: string; page?: number };

export const EVENT_KINDS: EventKind[] = ["festival", "market", "music", "food", "sports", "workshop", "exhibition", "community", "charity", "business", "other"];
export const EVENT_WHENS: EventWhen[] = ["upcoming", "weekend", "month", "past"];

/** Melaka time, whatever the reader's device says. */
export const EVENT_TZ = "Asia/Kuala_Lumpur";

export const eventHref = (slug: string) => `/events/${slug}`;

export function eventsQuery(f: EventFilters): URLSearchParams {
  const q = new URLSearchParams();
  if (f.date) q.set("date", f.date);
  else if (f.when && f.when !== "upcoming") q.set("when", f.when);
  if (f.kind) q.set("kind", f.kind);
  if (f.area) q.set("area", f.area);
  if (f.q) q.set("q", f.q);
  if (f.page && f.page > 1) q.set("page", String(f.page));
  return q;
}

export function eventsAddress(f: EventFilters): string {
  const q = eventsQuery(f);
  return q.size ? `/events/all?${q}` : "/events/all";
}

export function kindLabel(t: Translate, kind: EventKind): string {
  const labels: Record<EventKind, string> = {
    festival: t("Festival"),
    market: t("Market"),
    music: t("Music"),
    food: t("Food"),
    sports: t("Sports"),
    workshop: t("Workshop"),
    exhibition: t("Exhibition"),
    community: t("Community"),
    charity: t("Charity"),
    business: t("Business"),
    other: t("Other"),
  };
  return labels[kind];
}

/** A colour per kind, so the page has some life: [chip, solid block]. */
export const KIND_TONE: Record<EventKind, { chip: string; block: string }> = {
  festival: { chip: "bg-gula-100 text-gula-800 dark:bg-gula-900 dark:text-gula-100", block: "bg-gula-600" },
  market: { chip: "bg-marigold-100 text-marigold-900 dark:bg-marigold-900 dark:text-marigold-100", block: "bg-marigold-500" },
  music: { chip: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200", block: "bg-violet-600" },
  food: { chip: "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-200", block: "bg-orange-600" },
  sports: { chip: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200", block: "bg-sky-600" },
  workshop: { chip: "bg-pandan-100 text-pandan-800 dark:bg-pandan-950 dark:text-pandan-200", block: "bg-pandan-600" },
  exhibition: { chip: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200", block: "bg-rose-600" },
  community: { chip: "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200", block: "bg-teal-600" },
  charity: { chip: "bg-pink-100 text-pink-800 dark:bg-pink-950 dark:text-pink-200", block: "bg-pink-600" },
  business: { chip: "bg-santan-200 text-santan-800 dark:bg-santan-800 dark:text-santan-100", block: "bg-santan-700" },
  other: { chip: "bg-santan-100 text-santan-700 dark:bg-santan-800 dark:text-santan-200", block: "bg-santan-500" },
};

export function ctaText(t: Translate, label: EventCtaLabel): string {
  const labels: Record<EventCtaLabel, string> = {
    tickets: t("Get Tickets"),
    register: t("Register Now"),
    apply: t("Apply to Join"),
    book: t("Book a Spot"),
    rsvp: t("Say You're Going"),
    info: t("Find Out More"),
    website: t("Visit Official Website"),
  };
  return labels[label];
}

/** Where the button goes on this site, or the organiser's own address. */
export function ctaHref(cta: EventCta): { href: string; external: boolean } {
  if (cta.kind === "link" && cta.url) return { href: cta.url, external: true };
  if (cta.kind === "business" && cta.business_slug) return { href: businessHref(cta.business_slug), external: false };
  if (cta.kind === "article" && cta.article) return { href: `/news/${cta.article.category ?? "local"}/${cta.article.slug}`, external: false };
  return { href: "#", external: false };
}

export function priceText(t: Translate, type: EventPriceType, text: string | null): string {
  if (type === "free") return t("Free");
  if (type === "donation") return text ? t("By donation · {text}", { text }) : t("By donation");
  return text ?? t("Paid");
}

const intlLocale = (lang: string) => (lang === "ms" ? "ms-MY" : lang === "zh" ? "zh-CN" : "en-MY");

/** "Sat 14 Dec", "Sat 14 – Sun 15 Dec", "14 Dec, 7:00 pm – 10:00 pm" in Melaka time. */
export function eventDateText(lang: string, e: Pick<EventCard, "starts_at" | "ends_at" | "is_all_day">, withTime = true): string {
  if (!e.starts_at) return "";
  const locale = intlLocale(lang);
  const start = new Date(e.starts_at);
  const end = e.ends_at ? new Date(e.ends_at) : null;
  const day = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: EVENT_TZ });
  const time = new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", timeZone: EVENT_TZ });
  const sameDay = !end || day.format(start) === day.format(end);
  if (sameDay) {
    if (e.is_all_day || !withTime) return day.format(start);
    return end ? `${day.format(start)}, ${time.format(start)} – ${time.format(end)}` : `${day.format(start)}, ${time.format(start)}`;
  }
  return `${day.format(start)} – ${day.format(end!)}`;
}

/** The big date block on a card: month on top, day underneath. */
export function dateBlock(lang: string, iso: string | null): { month: string; day: string; weekday: string } | null {
  if (!iso) return null;
  const d = new Date(iso);
  const locale = intlLocale(lang);
  return {
    month: new Intl.DateTimeFormat(locale, { month: "short", timeZone: EVENT_TZ }).format(d),
    day: new Intl.DateTimeFormat(locale, { day: "numeric", timeZone: EVENT_TZ }).format(d),
    weekday: new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: EVENT_TZ }).format(d),
  };
}

export function monthHeading(lang: string, iso: string): string {
  return new Intl.DateTimeFormat(intlLocale(lang), { month: "long", year: "numeric", timeZone: EVENT_TZ }).format(new Date(iso));
}

/** Whole days from now until a moment (0 = today, negative = passed). */
export function daysUntil(iso: string, now = Date.now()): number {
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: EVENT_TZ });
  const a = Date.parse(fmt.format(new Date(now)));
  const b = Date.parse(fmt.format(new Date(iso)));
  return Math.round((b - a) / 86_400_000);
}

/** "Happening now", "Today", "Tomorrow", "In 5 days". Null for far-off or past ones. */
export function soonText(t: Translate, e: Pick<EventCard, "starts_at" | "ends_at">, now = Date.now()): string | null {
  if (!e.starts_at) return null;
  const start = Date.parse(e.starts_at);
  const end = e.ends_at ? Date.parse(e.ends_at) : null;
  if (start <= now && end !== null && end >= now) return t("Happening now");
  const days = daysUntil(e.starts_at, now);
  if (days < 0) return null;
  if (days === 0) return t("Today");
  if (days === 1) return t("Tomorrow");
  if (days <= 14) return t("In {count} days", { count: days });
  return null;
}

/** "Apply by Fri 20 Dec · 3 days left". Null when there is no deadline or it has passed. */
export function deadlineText(t: Translate, lang: string, iso: string | null, now = Date.now()): { text: string; urgent: boolean } | null {
  if (!iso || Date.parse(iso) < now) return null;
  const days = daysUntil(iso, now);
  const date = new Intl.DateTimeFormat(intlLocale(lang), { weekday: "short", day: "numeric", month: "short", timeZone: EVENT_TZ }).format(new Date(iso));
  const left = days === 0 ? t("last day") : days === 1 ? t("1 day left") : t("{count} days left", { count: days });
  return { text: t("Sign up by {date} · {left}", { date, left }), urgent: days <= 3 };
}

/** "Jonker Street, Bandar Hilir"; the area is left out when the venue already says it. */
export function whereText(e: Pick<EventCard, "venue_name" | "area">): string {
  const venue = e.venue_name?.trim() ?? "";
  const area = e.area?.name ?? "";
  if (!venue) return area;
  return area && !venue.toLowerCase().includes(area.toLowerCase()) ? `${venue}, ${area}` : venue;
}
