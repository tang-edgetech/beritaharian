import type { StatusTone } from "@/components/status-badge";
import type { CheckoutResolution, CheckoutStatus, OnlineCheckout, SalesSummary } from "@cendol/api-client";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";

/** Tone for each "Pay online" attempt status; the label comes from the API. */
export const CHECKOUT_TONE: Record<CheckoutStatus, StatusTone> = {
  open: "neutral",
  paid: "good",
  failed: "neutral",
  cancelled: "neutral",
  expired: "neutral",
  review: "danger",
  resolved: "good",
};

/** Finance › Online Payments tabs; each is its own page at /billing/online/{key}. */
export const ONLINE_TABS: { key: string; label: string; description: string; statuses: CheckoutStatus[]; count?: (s: SalesSummary) => number }[] = [
  {
    key: "review",
    label: "Needs Review",
    description: "The gateway took the money, but it couldn't go on its invoice (usually because the invoice was voided first). Apply it to another invoice, or record the refund.",
    statuses: ["review"],
    count: (s) => s.online_to_review,
  },
  { key: "paid", label: "Paid", description: "Paid online. Each one has its payment and receipt recorded automatically.", statuses: ["paid", "resolved"] },
  {
    key: "waiting",
    label: "Waiting for Payer",
    description: "Checkouts the payer opened but hasn't finished. They're checked with the gateway every hour and expire after three days.",
    statuses: ["open"],
  },
  { key: "not-paid", label: "Not Paid", description: "The payer cancelled, the bank declined, or nothing arrived in time. Nothing was recorded.", statuses: ["failed", "cancelled", "expired"] },
  { key: "all", label: "All", description: "Every pay-online attempt, whatever happened to it.", statuses: [] },
];

export const RESOLUTION_CHOICES: { value: CheckoutResolution; label: string; hint: string }[] = [
  { value: "applied", label: "Apply to Another Invoice", hint: "Records the payment and receipt on an open invoice of the same customer." },
  { value: "refunded", label: "Refunded to the Payer", hint: "You refunded it in the Billplz or PayPal dashboard. Nothing is recorded here." },
  { value: "other", label: "Handled Another Way", hint: "Say what was done in the note." },
];

export function onlinePaymentUrl(id: string): string {
  return `/billing/online/${id}`;
}

export function useOnlineCheckout(id: string) {
  return useQuery({
    queryKey: ["online-checkout", id],
    queryFn: () => api.get<{ data: OnlineCheckout }>(`admin/billing/online-payments/${id}`).then((r) => r.data),
  });
}
