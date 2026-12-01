"use client";

import type {
  AdminAdSlot,
  AdminPlan,
  InvoiceRef,
  PlacementQueue,
  PlacementStage,
  PlanFeatureField,
  PlanFeatures,
  PlanInterval,
  SalesSummary,
  SlotKind,
  SlotScope,
  SubscriptionStatus,
} from "@cendol/api-client";
import type { StatusTone } from "@/components/status-badge";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { useAuth } from "./auth";

/** Who can see the sales side of Finance (plans, slots, subscriptions). */
export const SALES_VIEW = ["billing.view", "billing.plans"];
/** Who can see promotion bookings. Moderators only have placements.manage. */
export const PROMOTIONS_VIEW = ["billing.view", "placements.manage"];

export const INTERVAL_LABEL: Record<PlanInterval, { short: string; long: string }> = {
  month: { short: "/ month", long: "Every month" },
  year: { short: "/ year", long: "Every year" },
};

export const SUBSCRIPTION_TONE: Record<SubscriptionStatus, StatusTone> = {
  pending: "warning",
  active: "good",
  past_due: "danger",
  cancelled: "neutral",
  expired: "neutral",
};

export const PLACEMENT_TONE: Record<PlacementStage, StatusTone> = {
  review: "warning",
  awaiting_payment: "warning",
  scheduled: "good",
  upcoming: "good",
  live: "good",
  ended: "neutral",
  rejected: "danger",
  cancelled: "neutral",
};

export const SLOT_KINDS: { value: SlotKind; label: string; hint: string }[] = [
  { value: "card", label: "Sponsored card", hint: "The place's photo, name, rating and area, shown as a card among other places." },
  { value: "shoutout", label: "Shout-out", hint: "One short line of text written by the owner (up to 120 characters), linking to the place." },
];

export const SLOT_SCOPES: { value: SlotScope; label: string; hint: string }[] = [
  { value: "none", label: "Whole site", hint: "One shared spot, e.g. the home page. Everyone books the same space." },
  { value: "sector", label: "Per sector", hint: "Booked for one sector, e.g. only on Food & drink pages. Each sector has its own space." },
  { value: "area", label: "Per area", hint: "Booked for one district or town. Each area has its own space." },
];

export const SUBSCRIPTION_TABS: { key: string; label: string; description: string; statuses: SubscriptionStatus[] }[] = [
  { key: "active", label: "Active", description: "Plans running now, including ones set to stop at the end of their period.", statuses: ["active"] },
  { key: "renewal-unpaid", label: "Renewal unpaid", description: "The renewal invoice wasn't paid in time. The listing keeps its perks for the grace period, then goes back to the free plan.", statuses: ["past_due"] },
  { key: "waiting", label: "Waiting for payment", description: "New orders. The plan starts when the invoice is paid.", statuses: ["pending"] },
  { key: "ended", label: "Ended", description: "Plans that were cancelled or ran out.", statuses: ["cancelled", "expired"] },
  { key: "all", label: "All", description: "Every plan order, whatever its status.", statuses: [] },
];

export const PLACEMENT_QUEUES: { key: PlacementQueue; label: string; description: string; count?: (s: SalesSummary) => number }[] = [
  { key: "review", label: "To check", description: "New bookings. Check the dates and wording, then approve to send the invoice, or turn it down with a reason.", count: (s) => s.bookings_to_check },
  { key: "awaiting", label: "Waiting for payment", description: "Approved and invoiced. A booking only runs once its invoice is paid." },
  { key: "upcoming", label: "Booked", description: "Paid bookings that start later." },
  { key: "live", label: "Showing now", description: "Bookings on the site today. Drag them to set the order they show in within each slot.", count: (s) => s.bookings_live },
  { key: "ended", label: "Ended", description: "Paid bookings that have finished." },
  { key: "closed", label: "Not accepted or cancelled", description: "Bookings turned down by staff, or cancelled by staff or the owner." },
  { key: "all", label: "All", description: "Every booking, whatever its status." },
];

/** Plain-words summary of a plan's perks, e.g. "10 photos · Badge · Stats · 10% off promotions". */
export function perkSummary(features: PlanFeatures, fields: PlanFeatureField[]): string {
  const parts = fields
    .map((field) => {
      const value = features[field.key];
      if (field.key === "max_photos") return `${value} photos`;
      if (field.key === "slot_discount_percent") return Number(value) > 0 ? `${value}% off promotions` : null;
      if (field.type === "boolean") return value ? field.label.replace(/"/g, "") : null;
      return `${field.label}: ${value}`;
    })
    .filter(Boolean);
  return parts.join(" · ");
}

/** Where a placement shows: "Home page", or "Food & drink pages" for scoped slots. */
export function placementWhere(p: { sector: { name: string } | null; area: { name: string } | null; slot: { scope: SlotScope } | null }): string | null {
  if (p.slot?.scope === "sector") return p.sector ? `Sector: ${p.sector.name}` : "Sector not set";
  if (p.slot?.scope === "area") return p.area ? `Area: ${p.area.name}` : "Area not set";
  return null;
}

/** The invoice page. */
export function invoiceHref(invoice: InvoiceRef): string {
  return `/billing/invoices/${invoice.id}/details`;
}

/** The customer page. */
export function customerHref(customer: { id: string }): string {
  return `/billing/customers/${customer.id}/details`;
}

export function useSalesSummary() {
  const { can } = useAuth();
  return useQuery({
    queryKey: ["sales-summary"],
    queryFn: () => api.get<{ data: SalesSummary }>("admin/billing/sales-summary").then((r) => r.data),
    enabled: ["billing.view", "billing.plans", "placements.manage"].some((p) => can(p)),
    refetchInterval: 60_000,
  });
}

export function usePlans(enabled = true) {
  return useQuery({
    queryKey: ["billing-plans"],
    queryFn: () => api.get<{ data: AdminPlan[]; features: PlanFeatureField[] }>("admin/billing/plans"),
    staleTime: 30_000,
    enabled,
  });
}

export function useSlots(enabled = true) {
  return useQuery({
    queryKey: ["billing-slots"],
    queryFn: () => api.get<{ data: AdminAdSlot[] }>("admin/billing/slots").then((r) => r.data),
    staleTime: 30_000,
    enabled,
  });
}
