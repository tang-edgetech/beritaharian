import type { StatusTone } from "@/components/status-badge";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useQuery } from "@tanstack/react-query";
import type { EventCtaKind, EventCtaLabel, EventKind, EventPriceType, EventStatus } from "@cendol/api-client";

export const EVENT_STATUS: Record<EventStatus, { label: string; tone: StatusTone }> = {
  draft: { label: "Draft", tone: "neutral" },
  pending: { label: "Waiting for a Check", tone: "warning" },
  published: { label: "Live", tone: "good" },
  rejected: { label: "Sent Back", tone: "danger" },
};

export const EVENT_KINDS: { value: EventKind; label: string }[] = [
  { value: "festival", label: "Festival" },
  { value: "market", label: "Market" },
  { value: "music", label: "Music" },
  { value: "food", label: "Food" },
  { value: "sports", label: "Sports" },
  { value: "workshop", label: "Workshop" },
  { value: "exhibition", label: "Exhibition" },
  { value: "community", label: "Community" },
  { value: "charity", label: "Charity" },
  { value: "business", label: "Business" },
  { value: "other", label: "Other" },
];

export const EVENT_PRICES: { value: EventPriceType; label: string }[] = [
  { value: "free", label: "Free" },
  { value: "paid", label: "Paid" },
  { value: "donation", label: "By Donation" },
];

export const EVENT_CTA_KINDS: { value: EventCtaKind; label: string; hint: string }[] = [
  { value: "link", label: "Organiser's Own Page", hint: "Their sign-up form, ticket page or official website. Opens in a new tab." },
  { value: "business", label: "Their Business Page Here", hint: "The organiser's page on Cendol Satay. Choose the business below." },
  { value: "article", label: "A Story Here", hint: "A Cendol Satay story with the details." },
  { value: "none", label: "No Button", hint: "Just the write-up: nothing to sign up for." },
];

/** The words on the button; the website translates them. */
export const EVENT_CTA_LABELS: { value: EventCtaLabel; label: string }[] = [
  { value: "tickets", label: "Get Tickets" },
  { value: "register", label: "Register Now" },
  { value: "apply", label: "Apply to Join" },
  { value: "book", label: "Book a Spot" },
  { value: "rsvp", label: "Say You're Going" },
  { value: "info", label: "Find Out More" },
  { value: "website", label: "Visit Official Website" },
];

export const kindLabel = (kind: EventKind) => EVENT_KINDS.find((k) => k.value === kind)?.label ?? kind;

/** "Sat 14 Dec, 7:00 pm" in Melaka time. */
export function eventWhen(starts: string | null, ends: string | null): string {
  if (!starts) return "No date";
  const day = new Intl.DateTimeFormat("en-MY", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kuala_Lumpur" });
  const time = new Intl.DateTimeFormat("en-MY", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kuala_Lumpur" });
  const s = new Date(starts);
  if (!ends) return `${day.format(s)}, ${time.format(s)}`;
  const e = new Date(ends);
  return day.format(s) === day.format(e) ? `${day.format(s)}, ${time.format(s)} – ${time.format(e)}` : `${day.format(s)} – ${day.format(e)}`;
}

/** ISO → datetime-local value in Melaka time, and back. */
export function toMelakaInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}
export const fromMelakaInput = (value: string) => (value ? `${value}:00+08:00` : null);

/** The public site's address for an event. */
export function eventUrl(slug: string): string {
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  return `${site}/events/${slug}`;
}

/** How many events from businesses wait for a check. */
export function usePendingEvents() {
  const { can } = useAuth();
  return useQuery({
    queryKey: ["listing", "events-pending-count"],
    queryFn: () => api.get<{ meta: { pending: number } }>("admin/events", { per_page: 1 }).then((r) => r.meta.pending),
    enabled: can("events.manage"),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}
