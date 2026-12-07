"use client";

import { useConfirm } from "@/components/confirm-dialog";
import { FormField } from "@/components/form-field";
import { PageHeader } from "@/components/page-header";
import { useReasonDialog } from "@/components/reason-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { DIRECTORY_PERMISSIONS, publicPlaceUrl } from "@/lib/directory";
import { formatDateTime } from "@/lib/format";
import { notify } from "@/lib/notify";
import { customerHref, invoiceHref, placementWhere } from "@/lib/sales";
import type { AdminPlacement, PlacementQueue } from "@cendol/api-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, Building2, Check, ExternalLink, FileText, Loader2, MapPinned, X } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { dateRange } from "./placement-listing";
import { PlacementPreview } from "./placement-preview";
import { InvoiceRefBadge, PlacementStatusBadge } from "./sales-badges";

const STAGE_QUEUE: Record<AdminPlacement["stage"], PlacementQueue> = {
  review: "review",
  awaiting_payment: "awaiting",
  scheduled: "upcoming",
  upcoming: "upcoming",
  live: "live",
  ended: "ended",
  rejected: "closed",
  cancelled: "closed",
};

/** Edits the shout-out or card text before (or while) it runs. */
function HeadlineEditor({ placement, onSaved }: { placement: AdminPlacement; onSaved: (p: AdminPlacement) => void }) {
  const [text, setText] = useState(placement.headline ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const shoutout = placement.slot?.kind === "shoutout";

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (shoutout && !text.trim()) {
      setError("A shout-out needs some text.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await api.put<{ message: string; data: AdminPlacement }>(`admin/billing/placements/${placement.id}`, { headline: text.trim() || null });
      notify.success(result.message);
      onSaved(result.data);
    } catch (e) {
      notify.error(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form id="placement-headline-form" className="placement-headline-form flex flex-col gap-3" onSubmit={submit} noValidate>
      <FormField
        id="placement-headline"
        label={shoutout ? "Shout-Out Text" : "Line Under the Name (Optional)"}
        error={error ?? undefined}
        hint={`${text.length}/120. Fix spelling or anything that breaks the rules. The owner sees the new text.`}
      >
        <Input id="placement-headline" maxLength={120} value={text} onChange={(e) => setText(e.target.value)} />
      </FormField>
      <div className="flex justify-end">
        <Button type="submit" variant="outline" disabled={busy || text === (placement.headline ?? "")}>
          {busy ? <Loader2 className="animate-spin" /> : null}
          Save Text
        </Button>
      </div>
    </form>
  );
}

/** One promotion booking: preview, facts, text fix, and approve / not accepted / cancel. */
export function PlacementDetail({ id }: { id: string }) {
  const { can } = useAuth();
  const confirm = useConfirm();
  const [askReason, reasonDialog] = useReasonDialog();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const queryKey = ["billing-placement", id];
  const query = useQuery({
    queryKey,
    queryFn: () => api.get<{ data: AdminPlacement }>(`admin/billing/placements/${id}`).then((r) => r.data),
  });
  const p = query.data;
  const canManage = can("placements.manage");

  async function decide(action: "approve" | "reject" | "cancel") {
    if (!p) return;
    let reason: string | null = null;
    if (action === "approve") {
      const ok = await confirm({
        title: "Approve This Booking?",
        description: `An invoice for ${p.price} is issued and emailed to the owner. The booking runs on its dates once the invoice is paid.`,
        confirmLabel: "Approve and Invoice",
      });
      if (!ok) return;
    } else {
      const paid = p.status === "scheduled";
      reason = await askReason(
        action === "reject"
          ? {
              title: "Don't Accept This Booking?",
              description: "The booking is closed and nothing is charged. The owner sees your reason, so keep it polite and say what would be accepted.",
              label: "Reason (the Owner Will See This)",
              placeholder: "e.g. The text makes a health claim we can't publish. Please book again without it.",
              requiredMessage: "Please write a short reason. The owner will see it.",
              confirmLabel: "Not Accepted",
              danger: true,
            }
          : {
              title: "Cancel This Booking?",
              description: paid
                ? "It stops showing straight away. It was paid, so refund or credit the owner from its invoice afterwards."
                : "It won't show, and its unpaid invoice is cancelled. The owner sees your reason.",
              label: "Reason (the Owner Will See This)",
              requiredMessage: "Please write a short reason. The owner will see it.",
              confirmLabel: "Cancel Booking",
              danger: true,
            },
      );
      if (reason === null) return;
    }
    setBusy(true);
    try {
      const result = await api.post<{ message: string; data: AdminPlacement }>(`admin/billing/placements/${p.id}/decide`, { action, reason });
      notify.success(result.message);
      queryClient.setQueryData(queryKey, result.data);
      await queryClient.invalidateQueries({ queryKey: ["listing"] });
      await queryClient.invalidateQueries({ queryKey: ["sales-summary"] });
      await queryClient.invalidateQueries({ queryKey: ["placements-showing-now"] });
    } catch (error) {
      notify.error(error);
    } finally {
      setBusy(false);
    }
  }

  const open = p && (p.status === "review" || p.status === "awaiting_payment" || (p.status === "scheduled" && p.stage !== "ended"));
  const actions =
    p && canManage ? (
      <>
        {p.status === "review" ? (
          <>
            <Button disabled={busy} onClick={() => decide("approve")}>
              <Check />
              Approve
            </Button>
            <Button variant="outline" className="text-destructive" disabled={busy} onClick={() => decide("reject")}>
              <X />
              Not Accepted
            </Button>
          </>
        ) : null}
        {open && p.status !== "review" ? (
          <Button variant="outline" className="text-destructive" disabled={busy} onClick={() => decide("cancel")}>
            <Ban />
            Cancel Booking
          </Button>
        ) : null}
      </>
    ) : null;

  const where = p ? placementWhere(p) : null;

  return (
    <>
      <PageHeader
        back={p ? `/billing/promotions/${STAGE_QUEUE[p.stage]}` : "/billing/promotions/review"}
        backLabel="Promotions"
        title={p ? `${p.business?.name ?? "Place removed"} · ${p.slot?.name ?? "Promotion"}` : <Skeleton className="h-8 w-64" />}
        description={
          p ? (
            <span className="flex flex-wrap items-center gap-2">
              <PlacementStatusBadge stage={p.stage} label={p.status_label} />
              <span>{dateRange(p.starts_on, p.ends_on)}</span>
              <span aria-hidden>·</span>
              <span>{p.price}</span>
            </span>
          ) : null
        }
        actions={actions}
      />
      {query.isPending ? (
        <Skeleton className="h-96 w-full rounded-xl" />
      ) : query.isError ? (
        <p className="panel-card">{query.error.message}</p>
      ) : p ? (
        <div className="placement-detail grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="placement-main flex min-w-0 flex-col gap-4">
            {p.review_note && (p.status === "rejected" || p.status === "cancelled") ? (
              <p className="placement-note rounded-xl border border-red-200 bg-red-50 p-4 text-sm dark:border-red-900 dark:bg-red-950/40">
                <span className="font-semibold">{p.status === "rejected" ? "Not Accepted" : "Cancelled"}:</span> {p.review_note}
              </p>
            ) : null}
            {p.status === "cancelled" && p.paid_at ? (
              <p className="placement-refund-hint rounded-xl border border-marigold-200 bg-marigold-50 p-4 text-sm dark:border-marigold-900 dark:bg-marigold-900/30">
                This booking was paid before it was cancelled. Refund or credit the owner from its invoice
                {p.invoice && can("billing.view") ? (
                  <>
                    {" "}
                    <Link href={invoiceHref(p.invoice)} className="font-medium underline underline-offset-4">
                      {p.invoice.number}
                    </Link>
                  </>
                ) : null}
                .
              </p>
            ) : null}

            <section className="placement-preview-section panel-card flex flex-col gap-3" aria-labelledby="placement-preview-title">
              <div>
                <h2 id="placement-preview-title" className="panel-card-title">
                  How It Looks
                </h2>
                <p className="panel-card-description">A close preview of the public site. It always carries the “Sponsored” label.</p>
              </div>
              <PlacementPreview placement={p} />
              {canManage && open ? <HeadlineEditor key={p.headline ?? ""} placement={p} onSaved={(saved) => queryClient.setQueryData(queryKey, saved)} /> : null}
            </section>

            <section className="placement-facts panel-card text-sm" aria-labelledby="placement-facts-title">
              <h2 id="placement-facts-title" className="panel-card-title mb-3">
                Booking
              </h2>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
                <dt className="text-muted-foreground">Slot</dt>
                <dd>
                  {p.slot ? (can("billing.view") || can("billing.plans") ? <Link href={`/billing/slots/${p.slot.slug}`} className="hover:underline">{p.slot.name}</Link> : p.slot.name) : "—"}
                  {where ? <span className="block text-xs text-muted-foreground">{where}</span> : null}
                </dd>
                <dt className="text-muted-foreground">Dates</dt>
                <dd>
                  {dateRange(p.starts_on, p.ends_on)} ({p.days} {p.days === 1 ? "day" : "days"})
                </dd>
                <dt className="text-muted-foreground">Price</dt>
                <dd>
                  {p.price}
                  {p.discount ? <span className="block text-xs text-muted-foreground">After a {p.discount} plan discount</span> : null}
                </dd>
                <dt className="text-muted-foreground">Clicks</dt>
                <dd className="tabular-nums">{p.clicks}</dd>
                <dt className="text-muted-foreground">Booked</dt>
                <dd>
                  {formatDateTime(p.created_at)}
                  {p.ordered_by ? ` by ${p.ordered_by.name}` : ""}
                  {p.ordered_by?.email ? <span className="block text-xs text-muted-foreground">{p.ordered_by.email}</span> : null}
                </dd>
                {p.reviewed_at ? (
                  <>
                    <dt className="text-muted-foreground">Checked</dt>
                    <dd>
                      {formatDateTime(p.reviewed_at)}
                      {p.reviewed_by ? ` by ${p.reviewed_by.name}` : ""}
                    </dd>
                  </>
                ) : null}
                {p.paid_at ? (
                  <>
                    <dt className="text-muted-foreground">Paid</dt>
                    <dd>{formatDateTime(p.paid_at)}</dd>
                  </>
                ) : null}
              </dl>
            </section>
          </div>

          <aside className="placement-side flex flex-col gap-4 self-start">
            <section className="placement-invoice panel-card flex flex-col gap-2 text-sm">
              <h2 className="panel-card-title">Invoice</h2>
              {p.invoice ? (
                <>
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-medium">{p.invoice.number}</span>
                    <InvoiceRefBadge invoice={p.invoice} />
                  </p>
                  <p className="text-muted-foreground">
                    Total {p.invoice.total} · owing {p.invoice.balance}
                  </p>
                  {can("billing.view") ? (
                    <Button asChild variant="outline" size="sm" className="justify-start">
                      <Link href={invoiceHref(p.invoice)}>
                        <FileText />
                        Open the Invoice
                      </Link>
                    </Button>
                  ) : null}
                </>
              ) : (
                <p className="text-muted-foreground">{p.status === "review" ? "Issued and emailed when you approve." : "No invoice."}</p>
              )}
            </section>
            <section className="placement-place panel-card flex flex-col gap-2 text-sm">
              <h2 className="panel-card-title">Place</h2>
              {p.business ? (
                <>
                  <p className="font-medium">{p.business.name}</p>
                  {DIRECTORY_PERMISSIONS.some((perm) => can(perm)) ? (
                    <Button asChild variant="outline" size="sm" className="justify-start">
                      <Link href={`/directory/businesses/${p.business.id}/details`}>
                        <MapPinned />
                        Open the Place
                      </Link>
                    </Button>
                  ) : null}
                  <Button asChild variant="outline" size="sm" className="justify-start">
                    <a href={publicPlaceUrl(p.business.sector, p.business.slug)} target="_blank" rel="noreferrer">
                      <ExternalLink />
                      See It on the Site
                    </a>
                  </Button>
                </>
              ) : (
                <p className="text-muted-foreground">This place has been removed.</p>
              )}
              {p.customer && can("billing.view") ? (
                <Button asChild variant="outline" size="sm" className="justify-start">
                  <Link href={customerHref(p.customer)}>
                    <Building2 />
                    Customer: {p.customer.name}
                  </Link>
                </Button>
              ) : null}
            </section>
          </aside>
        </div>
      ) : null}
      {reasonDialog}
    </>
  );
}
