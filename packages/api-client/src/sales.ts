/* Monetisation: listing plans, promotion slots and bookings, and the invoices business owners see. */

import type { AdminTranslations, MediaItem, TranslationsInput } from "./types";
import type { SectorRef } from "./directory";

export type PlanInterval = "month" | "year";
export type SubscriptionStatus = "pending" | "active" | "past_due" | "cancelled" | "expired";
export type PlacementStatus = "review" | "awaiting_payment" | "scheduled" | "rejected" | "cancelled";
/** scheduled splits into upcoming, live and ended by date */
export type PlacementStage = PlacementStatus | "upcoming" | "live" | "ended";
export type SlotKind = "card" | "shoutout";
export type SlotScope = "none" | "sector" | "area";
export type PlacementQueue = "review" | "awaiting" | "upcoming" | "live" | "ended" | "closed" | "all";
export type OwnerInvoiceStatus = "issued" | "partially_paid" | "paid" | "credited" | "void";

export interface PlanFeatures {
  max_photos: number;
  /** "Supporting business" badge on the listing */
  badge: boolean;
  /** page views and contact taps for the owner */
  stats: boolean;
  slot_discount_percent: number;
  /** a business website at /site/{slug} */
  website: boolean;
  /** every template, not only the starters */
  site_all_templates: boolean;
  site_sections: number;
  site_pages: number;
  /** 0 = not featured; 1-3 = place in the labelled Featured strip, higher first */
  featured_tier: number;
}

export interface PlanFeatureField {
  key: keyof PlanFeatures;
  label: string;
  type: "number" | "boolean";
}

export interface Plan {
  slug: string;
  name: string;
  description: string | null;
  price_sen: number;
  /** formatted, e.g. "RM 79.00" */
  price: string;
  /** the price worked out per day, e.g. "RM 0.97", for "from RM1 a day" */
  price_per_day: string;
  interval: PlanInterval;
  is_free: boolean;
  /** the free plan every listing starts on */
  is_default: boolean;
  features: PlanFeatures;
}

export interface AdminPlan extends Plan {
  is_active: boolean;
  position: number;
  live_count: number | null;
  translations: AdminTranslations<"name" | "description">;
}

export interface InvoiceRef {
  /** invoice ulid, for /billing/invoices/{id} */
  id: string;
  number: string;
  status: OwnerInvoiceStatus;
  /** plain words: "Waiting for payment", "Part paid", "Paid", "Credited", "Cancelled" */
  status_label: string;
  total: string;
  balance: string;
  due_date: string | null;
  is_overdue: boolean;
}

export interface Subscription {
  id: string;
  status: SubscriptionStatus;
  status_label: string;
  plan: Plan | null;
  price: string;
  interval: PlanInterval;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  invoice: InvoiceRef | null;
  activated_at: string | null;
  cancelled_at: string | null;
  created_at: string;
}

export interface AdminSubscription extends Subscription {
  business: { id: string; name: string; slug: string; sector: string | null } | null;
  customer: { id: string; name: string } | null;
  ordered_by: { id: number; name: string } | null;
  /** only on the detail endpoint */
  invoices?: InvoiceRef[];
}

export interface AdSlot {
  slug: string;
  name: string;
  description: string | null;
  kind: SlotKind;
  scope: SlotScope;
  price_per_day_sen: number;
  price_per_day: string;
  /** bookings that can run on the same day (per sector/area when scoped) */
  capacity: number;
  min_days: number;
  max_days: number;
}

export interface AdminAdSlot extends AdSlot {
  is_active: boolean;
  position: number;
  live_count: number | null;
  translations: AdminTranslations<"name" | "description">;
}

export interface Placement {
  id: string;
  status: PlacementStatus;
  stage: PlacementStage;
  /** "Being checked", "Waiting for payment", "Booked", "Showing now", "Ended", "Not accepted", "Cancelled" */
  status_label: string;
  slot: { slug: string; name: string; kind: SlotKind; scope: SlotScope } | null;
  sector: { slug: string; name: string } | null;
  area: { slug: string; name: string } | null;
  headline: string | null;
  starts_on: string;
  ends_on: string;
  days: number;
  price: string;
  discount: string | null;
  /** staff reason when not accepted or cancelled */
  review_note: string | null;
  invoice: InvoiceRef | null;
  clicks: number;
  created_at: string;
}

export interface AdminPlacement extends Placement {
  business: { id: string; name: string; slug: string; sector: string | null } | null;
  customer: { id: string; name: string } | null;
  /** same shape as the public sponsored card, for previews */
  place: SponsoredItem["place"] | null;
  ordered_by: { id: number; name: string; email: string } | null;
  reviewed_by: { id: number; name: string } | null;
  reviewed_at: string | null;
  internal_note: string | null;
  position: number;
  paid_at: string | null;
}

export interface PlacementQuote {
  days: number;
  price_sen: number;
  discount_sen: number;
  total_sen: number;
  discount_percent: number;
  available: boolean;
  full_days: string[];
  /** plain reason when not available */
  message: string | null;
  price: string;
  discount: string | null;
  total: string;
}

/** GET /public/sponsored?slot= — always shown with a "Sponsored" label. */
export interface SponsoredItem {
  id: string;
  kind: SlotKind | null;
  headline: string | null;
  place: {
    slug: string;
    name: string;
    sector: SectorRef | null;
    area: { slug: string; name: string } | null;
    rating_avg: number;
    rating_count: number;
    cover: MediaItem | null;
  };
}

/** One way to pay online, e.g. FPX with a list of banks. Start it with POST me/businesses/{id}/invoices/{number}/checkout. */
export interface OnlinePayOption {
  key: "fpx" | "card" | "duitnow_qr" | "ewallet" | "paypal";
  label: string;
  gateway: "billplz" | "paypal";
  /** banks for FPX, wallets for e-wallet; null when there is nothing to pick */
  choices: { value: string; label: string }[] | null;
  choice_label: string | null;
}

export interface PayOption {
  driver: string;
  label: string;
  bank: string | null;
  account_name: string | null;
  account_no: string | null;
  /** quote this as the payment reference */
  reference: string;
  amount: string;
  needs_slip: boolean;
}

export interface OwnerInvoice extends InvoiceRef {
  issue_date: string | null;
  total_sen: number;
  balance_sen: number;
  reference: string | null;
}

export interface OwnerInvoiceDetail extends OwnerInvoice {
  lines: { description: string; quantity: number; unit: string | null; unit_price: string; discount: string | null; amount: string }[];
  subtotal: string;
  discount: string | null;
  tax: string | null;
  paid: string;
  payments: {
    id: string;
    amount: string;
    paid_on: string;
    method: string;
    reference: string | null;
    status: "pending" | "confirmed" | "rejected";
    /** "Being checked", "Received", "Not matched" */
    status_label: string;
    rejected_reason: string | null;
    /** receipt PDF at /me/businesses/{id}/receipts/{payment id}/pdf once confirmed */
    receipt_number: string | null;
  }[];
  /** false while a slip is being checked, or when nothing is owed */
  can_pay: boolean;
  pay_options: PayOption[];
  /** online ways to pay the whole balance; empty when online payment is off or nothing is owed */
  pay_online?: OnlinePayOption[];
}

export interface OwnerPlanPage {
  current_plan: Plan | null;
  subscription: Subscription | null;
  pending: Subscription | null;
  plans: Plan[];
  features: PlanFeatureField[];
  history: Subscription[];
  photos_used: number;
}

export interface OwnerPromotionsPage {
  slots: AdSlot[];
  bookings: Placement[];
  discount_percent: number;
}

export interface OwnerStats {
  available: boolean;
  days: { day: string; views: number; contact_clicks: number; website_clicks?: number }[];
  /** website_clicks: taps on the "Official Website" button (also counted in contact_clicks) */
  totals: { views: number; contact_clicks: number; website_clicks?: number } | null;
  promotion_clicks?: number;
  /** the business website's own counts; null when it has never been live */
  website: SiteStats | null;
}

/** A business website's counts over the last `days` days (owner Stats tab and admin). */
export interface SiteStats {
  status: "draft" | "live" | "suspended";
  days: number;
  totals: { visits: number; whatsapp: number; calls: number; directions: number };
  daily: { day: string; visits: number; whatsapp: number; calls: number; directions: number }[];
  /** sections visits scrolled to, most viewed first; percent = share of visits that reached it */
  sections: { key: string; label: string; views: number; percent: number }[];
  all_time_visits: number;
}

export interface SalesSummary {
  bookings_to_check: number;
  bookings_live: number;
  subscriptions_live: number;
  subscriptions_past_due: number;
  /** formatted monthly value of live plans */
  monthly_value: string;
  /** online payments whose money arrived but couldn't be applied to the invoice */
  online_to_review: number;
}

export interface PlanInput {
  name: string;
  description?: string;
  slug?: string;
  /** ringgit, e.g. 79 or 149.5 */
  price: number;
  interval: PlanInterval;
  features: Partial<PlanFeatures>;
  is_active?: boolean;
  is_default?: boolean;
  translations?: TranslationsInput<"name" | "description">;
}

export interface AdSlotInput {
  name: string;
  description?: string;
  slug?: string;
  kind: SlotKind;
  scope: SlotScope;
  /** ringgit */
  price_per_day: number;
  capacity: number;
  min_days: number;
  max_days: number;
  is_active?: boolean;
  translations?: TranslationsInput<"name" | "description">;
}

export interface BookingInput {
  slot: string;
  starts_on: string;
  ends_on: string;
  sector?: string;
  area?: string;
  /** required for shout-outs, max 120 */
  headline?: string;
}
