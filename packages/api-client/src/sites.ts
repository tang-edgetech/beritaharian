/*
  Business websites hosted on Cendol Satay (/site/{slug}): what owners edit and what readers see.
*/

import type { PlaceDetail } from "./directory";
import type { AdminTranslations, MediaItem, PublicBanner } from "./types";
import type { Plan } from "./sales";

export type SiteSectionKey = "hero" | "about" | "offerings" | "gallery" | "promotions" | "hours" | "reviews" | "faq" | "contact";
export type SitePageKey = "home" | "menu" | "gallery" | "about" | "contact";
export type SiteColor = "pandan" | "satay" | "marigold" | "gula" | "santan" | "laut";
export type SiteButton = "whatsapp" | "call" | "directions" | "email" | "website";
export type SiteLocale = "en" | "ms" | "zh";

/** Words an owner typed, in up to three languages; English is the fallback. */
export type SiteText = Partial<Record<SiteLocale, string>>;

export interface SiteOffering {
  name?: SiteText;
  description?: SiteText;
  price?: string;
  /** a photo id from the place's own photos */
  image?: string;
}

export interface SiteFaq {
  question?: SiteText;
  answer?: SiteText;
}

/** Everything any section can hold; each section uses its own part. */
export interface SiteSectionData {
  heading?: SiteText;
  tagline?: SiteText;
  body?: SiteText;
  note?: SiteText;
  button?: SiteButton;
  image?: string;
  items?: (SiteOffering & SiteFaq)[];
  images?: string[];
  show?: string[];
}

export interface SiteSection {
  key: SiteSectionKey;
  on: boolean;
  page: SitePageKey;
  data: SiteSectionData;
}

/** draft: never published · in_review · live · live_update_pending · rejected · suspended · offline (plan lapsed) */
export type SiteState = "draft" | "in_review" | "live" | "live_update_pending" | "rejected" | "suspended" | "offline";

export interface OwnerSite {
  id: string;
  template: string;
  color: SiteColor;
  status: "draft" | "live" | "suspended";
  review: "none" | "pending" | "rejected";
  state: SiteState;
  review_note: string | null;
  is_custom: boolean;
  is_online: boolean;
  /** e.g. "/site/kedai-ali" */
  path: string | null;
  sections: SiteSection[];
  usage: { sections: number; pages: number };
  has_pending: boolean;
  views: number;
  submitted_at: string | null;
  reviewed_at: string | null;
  published_at: string | null;
  updated_at: string | null;
}

export interface SiteTemplate {
  key: string;
  name: string;
  description: string | null;
  sections: SiteSectionKey[];
  colors: SiteColor[];
  is_starter: boolean;
  preview: MediaItem | null;
  /** whether the business's current plan includes it */
  available?: boolean;
}

export interface SiteLimits {
  website: boolean;
  all_templates: boolean;
  sections: number;
  pages: number;
}

export interface SiteSchema {
  sections: { key: SiteSectionKey; label: string; text: Record<string, number> }[];
  pages: SitePageKey[];
  colors: SiteColor[];
  buttons: SiteButton[];
  max: { offerings: number; gallery: number; faq: number };
}

/** GET /me/businesses/{id}/site */
export interface OwnerSitePage {
  site: OwnerSite | null;
  problems: string[];
  templates: SiteTemplate[];
  plan: Plan | null;
  limits: SiteLimits;
  photos: MediaItem[];
  schema: SiteSchema;
  /** formatted, e.g. "RM 300.00" */
  custom_layout_from: string;
  /** the latest custom layout request, if any */
  layout_request: SiteLayoutRequest | null;
}

/** PUT /me/businesses/{id}/site */
export interface SiteSaveInput {
  template: string;
  color?: SiteColor;
  sections?: SiteSection[];
}

/* ---- The published website, as readers see it (GET public/sites/{slug}) ---- */

export interface PublicSiteOffering {
  name: string | null;
  description: string | null;
  price: string | null;
  image: MediaItem | null;
}

export type PublicSiteSection =
  | { key: "hero"; tagline: string | null; button: SiteButton | null; image: MediaItem | null }
  | { key: "about"; heading: string | null; body: string | null }
  | { key: "offerings"; heading: string | null; items: PublicSiteOffering[] }
  | { key: "gallery"; heading: string | null; images: MediaItem[] }
  | { key: "faq"; heading: string | null; items: { question: string | null; answer: string | null }[] }
  | { key: "contact"; heading: string | null; note: string | null; show: string[] }
  | { key: "promotions" | "hours" | "reviews"; heading: string | null };

export interface PublicSitePage {
  key: SitePageKey;
  sections: PublicSiteSection[];
}

export interface PublicSite {
  id: string;
  template: string;
  color: SiteColor;
  pages: PublicSitePage[];
  published_at: string | null;
  place: PlaceDetail;
  promotions: PublicBanner[];
}

/* ---- Custom layouts and staff screens ---- */

export type SiteLayoutRequestStatus = "new" | "quoted" | "paid" | "done" | "declined";

/** An owner asking for a custom layout; staff reply with a quote invoice. */
export interface SiteLayoutRequest {
  id: string;
  status: SiteLayoutRequestStatus;
  message: string;
  /** formatted, e.g. "RM 450.00" */
  quote: string | null;
  invoice: { id: string; number: string | null; status: string; is_paid: boolean } | null;
  staff_note: string | null;
  created_at: string | null;
  handled_at: string | null;
}

/** GET admin/directory/site-requests */
export interface AdminSiteLayoutRequest extends SiteLayoutRequest {
  quote_sen: number | null;
  business: { id: string; name: string; slug: string; plan: string | null } | null;
  site: { id: string; state: SiteState; is_custom: boolean } | null;
  requested_by: { name: string; email: string } | null;
  handled_by: string | null;
}

/** A copy of the site kept for review or shown live. */
export interface SiteSnapshot {
  template: string;
  color: SiteColor;
  sections: SiteSection[];
}

/** GET admin/directory/sites */
export interface AdminSite extends OwnerSite {
  business: { id: string; name: string; slug: string; status: string } | null;
  plan: { slug: string; name: string } | null;
  pending: SiteSnapshot | null;
  published: SiteSnapshot | null;
  submitted_by: string | null;
  reviewed_by: string | null;
}

/** GET admin/directory/sites/{id} */
export interface AdminSiteDetail extends AdminSite {
  problems: string[];
  /** photos used in any copy, by id */
  media: Record<string, MediaItem>;
}

/** GET admin/directory/site-templates */
export interface AdminSiteTemplate extends SiteTemplate {
  is_active: boolean;
  position: number;
  sites_count: number | null;
  translations: AdminTranslations<"name" | "description">;
}
