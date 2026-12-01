import { StatusBadge } from "@/components/status-badge";
import { PLACEMENT_TONE, SUBSCRIPTION_TONE } from "@/lib/sales";
import type { InvoiceRef, PlacementStage, SubscriptionStatus } from "@cendol/api-client";

/** Words come from the API's status_label; the colour from the status. */
export function SubscriptionStatusBadge({ status, label, stopping }: { status: SubscriptionStatus; label: string; stopping?: boolean }) {
  return <StatusBadge tone={stopping ? "warning" : SUBSCRIPTION_TONE[status]}>{label}</StatusBadge>;
}

export function PlacementStatusBadge({ stage, label }: { stage: PlacementStage; label: string }) {
  return <StatusBadge tone={PLACEMENT_TONE[stage]}>{label}</StatusBadge>;
}

export function InvoiceRefBadge({ invoice }: { invoice: InvoiceRef }) {
  if (invoice.is_overdue) return <StatusBadge tone="danger">Overdue</StatusBadge>;
  const tone = invoice.status === "paid" || invoice.status === "credited" ? "good" : invoice.status === "void" ? "neutral" : "warning";
  return <StatusBadge tone={tone}>{invoice.status_label}</StatusBadge>;
}
