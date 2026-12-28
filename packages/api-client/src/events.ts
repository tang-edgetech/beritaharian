import type { MediaItem, RichTextNode } from "./types";

export type EventKind = "festival" | "market" | "music" | "food" | "sports" | "workshop" | "exhibition" | "community" | "charity" | "business" | "other";
export type EventPriceType = "free" | "paid" | "donation";
/** link: the organiser's own form, tickets or site. business: their page on Cendol Satay. article: a story here. none: no button. */
export type EventCtaKind = "link" | "business" | "article" | "none";
export type EventCtaLabel = "tickets" | "register" | "apply" | "book" | "rsvp" | "info" | "website";
export type EventStatus = "draft" | "pending" | "published" | "rejected";

export interface EventOrganiser {
  name: string;
  /** set when the organiser has a business page on Cendol Satay */
  business_slug: string | null;
  logo: MediaItem | null;
  is_claimed: boolean;
}

/** GET /public/events: one event in a list. */
export interface EventCard {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  kind: EventKind;
  cover: MediaItem | null;
  starts_at: string | null;
  ends_at: string | null;
  is_all_day: boolean;
  /** e.g. "Every Saturday until March" */
  schedule_note: string | null;
  /** last day to sign up or apply */
  deadline_at: string | null;
  venue_name: string | null;
  area: { slug: string; name: string } | null;
  price_type: EventPriceType;
  price_text: string | null;
  is_featured: boolean;
  organiser: EventOrganiser | null;
}

export interface EventCta {
  kind: Exclude<EventCtaKind, "none">;
  label: EventCtaLabel;
  url?: string;
  business_slug?: string;
  article?: { slug: string; category: string | null };
}

/** GET /public/events/{slug} */
export interface EventDetail extends EventCard {
  body: RichTextNode | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  /** null once it is over, or when there is no button */
  cta: EventCta | null;
  is_over: boolean;
  published_at: string | null;
  updated_at: string | null;
  related: EventCard[];
  more_from_organiser: number;
}

/** GET /public/events/front */
export interface EventFront {
  featured: EventCard[];
  weekend: EventCard[];
  closing_soon: EventCard[];
  kinds: { kind: EventKind; count: number }[];
  upcoming_total: number;
  /** the next seven days, today first */
  days: { date: string; count: number }[];
}

/** GET /public/events/pins: events that aren't over and have a spot on the map */
export interface EventPin extends EventCard {
  latitude: number;
  longitude: number;
}

/** The admin's view of an event. Full fields come from GET /admin/events/{id}. */
export interface AdminEvent {
  id: string;
  slug: string;
  title: string;
  kind: EventKind;
  status: EventStatus;
  is_featured: boolean;
  is_over: boolean;
  starts_at: string | null;
  ends_at: string | null;
  deadline_at: string | null;
  venue_name: string | null;
  area: { slug: string; name: string } | null;
  business: { slug: string; name: string } | null;
  organiser_name: string | null;
  cover: MediaItem | null;
  submitted_by: { name: string; is_staff: boolean } | null;
  views: number;
  cta_clicks: number;
  updated_at: string | null;
  excerpt?: string | null;
  body?: RichTextNode | null;
  is_all_day?: boolean;
  schedule_note?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  price_type?: EventPriceType;
  price_text?: string | null;
  cta_kind?: EventCtaKind;
  cta_label?: EventCtaLabel;
  cta_url?: string | null;
  cta_article?: { slug: string; title: string } | null;
  review_note?: string | null;
  reviewer?: string | null;
  published_at?: string | null;
  translations?: Record<string, { title: string | null; excerpt: string | null; body: RichTextNode | null }>;
}

/** An event as its business sees it in My Business. */
export interface OwnerEvent {
  id: string;
  slug: string;
  title: string;
  kind: EventKind;
  status: EventStatus;
  review_note: string | null;
  is_over: boolean;
  starts_at: string | null;
  ends_at: string | null;
  venue_name: string | null;
  cover: MediaItem | null;
  views: number;
  cta_clicks: number;
  excerpt?: string | null;
  body_text?: string;
  is_all_day?: boolean;
  schedule_note?: string | null;
  deadline_at?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  area?: string | null;
  price_type?: EventPriceType;
  price_text?: string | null;
  cta_kind?: EventCtaKind;
  cta_label?: EventCtaLabel;
  cta_url?: string | null;
}
