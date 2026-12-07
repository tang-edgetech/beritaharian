"use client";

import { useConfirm } from "@/components/confirm-dialog";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { DIRECTORY_PERMISSIONS, publicPlaceUrl } from "@/lib/directory";
import { formatDate, formatDateTime } from "@/lib/format";
import { notify } from "@/lib/notify";
import { customerHref, INTERVAL_LABEL, invoiceHref, SUBSCRIPTION_TABS } from "@/lib/sales";
import type { AdminSubscription } from "@cendol/api-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, CalendarX, ExternalLink, MapPinned, OctagonX } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { InvoiceRefBadge, SubscriptionStatusBadge } from "./sales-badges";

function tabFor(s: AdminSubscription): string {
  return SUBSCRIPTION_TABS.find((t) => t.statuses.includes(s.status))?.key ?? "all";
}

/** One plan order: dates, invoices, links to the place and customer, and stopping the plan. */
export function SubscriptionDetail({ id }: { id: string }) {
  const { can } = useAuth();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const query = useQuery({
    queryKey: ["billing-subscription", id],
    queryFn: () => api.get<{ data: AdminSubscription }>(`admin/billing/subscriptions/${id}`).then((r) => r.data),
  });
  const s = query.data;
  const live = s?.status === "active" || s?.status === "past_due";
  const canCancel = can("billing.plans");

  async function cancel(immediately: boolean) {
    if (!s) return;
    const pending = s.status === "pending";
    const ok = await confirm(
      pending
        ? {
            title: "Cancel This Plan Order?",
            description: "The order is cancelled and its unpaid invoice is voided. The listing stays on its current plan.",
            confirmLabel: "Cancel Order",
            danger: true,
          }
        : immediately
          ? {
              title: `Stop the ${s.plan?.name ?? ""} Plan Now?`,
              description: `${s.business?.name ?? "The listing"} goes back to the free plan straight away and loses its perks. Any unpaid renewal invoice is voided. Money already paid isn't refunded automatically: issue a credit note from the invoice if needed.`,
              confirmLabel: "Stop Now",
              danger: true,
            }
          : {
              title: "Stop at the End of the Period?",
              description: `The plan keeps running until ${formatDate(s.current_period_end)}, then the listing goes back to the free plan. No renewal invoice is sent.`,
              confirmLabel: "Stop at Period End",
            },
    );
    if (!ok) return;
    setBusy(true);
    try {
      const result = await api.post<{ message: string; data: AdminSubscription }>(`admin/billing/subscriptions/${s.id}/cancel`, { immediately: pending || immediately });
      notify.success(result.message);
      await query.refetch();
      await queryClient.invalidateQueries({ queryKey: ["listing"] });
      await queryClient.invalidateQueries({ queryKey: ["sales-summary"] });
    } catch (error) {
      notify.error(error);
    } finally {
      setBusy(false);
    }
  }

  const actions =
    s && canCancel ? (
      <>
        {s.status === "pending" ? (
          <Button variant="outline" className="text-destructive" disabled={busy} onClick={() => cancel(true)}>
            <OctagonX />
            Cancel Order
          </Button>
        ) : null}
        {live && !s.cancel_at_period_end ? (
          <Button variant="outline" disabled={busy} onClick={() => cancel(false)}>
            <CalendarX />
            Stop at Period End
          </Button>
        ) : null}
        {live ? (
          <Button variant="outline" className="text-destructive" disabled={busy} onClick={() => cancel(true)}>
            <OctagonX />
            Stop Now
          </Button>
        ) : null}
      </>
    ) : null;

  return (
    <>
      <PageHeader
        back={s ? `/billing/subscriptions/${tabFor(s)}` : "/billing/subscriptions/active"}
        backLabel="Subscriptions"
        title={s ? `${s.business?.name ?? "Place removed"} · ${s.plan?.name ?? "Plan"}` : <Skeleton className="h-8 w-64" />}
        description={
          s ? (
            <span className="flex flex-wrap items-center gap-2">
              <SubscriptionStatusBadge status={s.status} label={s.status_label} stopping={s.status === "active" && s.cancel_at_period_end} />
              <span>
                {s.price} {INTERVAL_LABEL[s.interval].short}
              </span>
            </span>
          ) : null
        }
        actions={actions}
      />
      {query.isPending ? (
        <Skeleton className="h-96 w-full rounded-xl" />
      ) : query.isError ? (
        <p className="panel-card">{query.error.message}</p>
      ) : s ? (
        <div className="subscription-detail grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="subscription-main flex min-w-0 flex-col gap-4">
            <section className="subscription-facts panel-card text-sm" aria-labelledby="subscription-facts-title">
              <h2 id="subscription-facts-title" className="panel-card-title mb-3">
                Plan
              </h2>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
                <dt className="text-muted-foreground">Plan</dt>
                <dd>{s.plan?.name ?? "—"}</dd>
                <dt className="text-muted-foreground">Price</dt>
                <dd>
                  {s.price} {INTERVAL_LABEL[s.interval].short}
                  <span className="block text-xs text-muted-foreground">The price when ordered or last renewed.</span>
                </dd>
                <dt className="text-muted-foreground">This Period</dt>
                <dd>
                  {s.current_period_start ? `${formatDate(s.current_period_start)} to ${formatDate(s.current_period_end)}` : "Starts when the invoice is paid"}
                </dd>
                {s.cancel_at_period_end && live ? (
                  <>
                    <dt className="text-muted-foreground">Stops</dt>
                    <dd>At the end of this period ({formatDate(s.current_period_end)})</dd>
                  </>
                ) : null}
                <dt className="text-muted-foreground">Ordered</dt>
                <dd>
                  {formatDateTime(s.created_at)}
                  {s.ordered_by ? ` by ${s.ordered_by.name}` : ""}
                </dd>
                {s.activated_at ? (
                  <>
                    <dt className="text-muted-foreground">Started</dt>
                    <dd>{formatDateTime(s.activated_at)}</dd>
                  </>
                ) : null}
                {s.cancelled_at ? (
                  <>
                    <dt className="text-muted-foreground">Cancelled</dt>
                    <dd>{formatDateTime(s.cancelled_at)}</dd>
                  </>
                ) : null}
              </dl>
            </section>

            <section className="subscription-invoices panel-card flex flex-col gap-3" aria-labelledby="subscription-invoices-title">
              <h2 id="subscription-invoices-title" className="panel-card-title">
                Invoices
              </h2>
              {s.invoices?.length ? (
                <div className="overflow-x-auto">
                  <Table className="subscription-invoice-table">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Number</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Due</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                        <TableHead className="text-right">Owing</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {s.invoices.map((invoice) => (
                        <TableRow key={invoice.id}>
                          <TableCell>
                            {can("billing.view") ? (
                              <Link href={invoiceHref(invoice)} className="font-mono text-xs font-medium hover:underline">
                                {invoice.number}
                              </Link>
                            ) : (
                              <span className="font-mono text-xs">{invoice.number}</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <InvoiceRefBadge invoice={invoice} />
                          </TableCell>
                          <TableCell className="whitespace-nowrap">{formatDate(invoice.due_date)}</TableCell>
                          <TableCell className="text-right whitespace-nowrap tabular-nums">{invoice.total}</TableCell>
                          <TableCell className="text-right whitespace-nowrap tabular-nums">{invoice.balance}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No invoices yet.</p>
              )}
            </section>
          </div>

          <aside className="subscription-links panel-card flex flex-col gap-2 self-start text-sm">
            <h2 className="panel-card-title">Place</h2>
            {s.business ? (
              <>
                <p className="font-medium">{s.business.name}</p>
                {DIRECTORY_PERMISSIONS.some((p) => can(p)) ? (
                  <Button asChild variant="outline" size="sm" className="justify-start">
                    <Link href={`/directory/businesses/${s.business.id}/details`}>
                      <MapPinned />
                      Open the Place
                    </Link>
                  </Button>
                ) : null}
                <Button asChild variant="outline" size="sm" className="justify-start">
                  <a href={publicPlaceUrl(s.business.sector, s.business.slug)} target="_blank" rel="noreferrer">
                    <ExternalLink />
                    See It on the Site
                  </a>
                </Button>
              </>
            ) : (
              <p className="text-muted-foreground">This place has been removed.</p>
            )}
            {s.customer && can("billing.view") ? (
              <Button asChild variant="outline" size="sm" className="justify-start">
                <Link href={customerHref(s.customer)}>
                  <Building2 />
                  Customer: {s.customer.name}
                </Link>
              </Button>
            ) : null}
          </aside>
        </div>
      ) : null}
    </>
  );
}
