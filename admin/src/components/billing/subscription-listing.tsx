"use client";

import { DataListing, type ListingColumn, type ListingFilter } from "@/components/data-listing/data-listing";
import { IconAction } from "@/components/icon-action";
import { useAuth } from "@/lib/auth";
import { formatDate, formatRelative } from "@/lib/format";
import { INTERVAL_LABEL, invoiceHref, usePlans } from "@/lib/sales";
import type { AdminSubscription, SubscriptionStatus } from "@cendol/api-client";
import { FolderOpen } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { InvoiceRefBadge, SubscriptionStatusBadge } from "./sales-badges";

export function subscriptionUrl(id: string): string {
  return `/billing/subscriptions/${id}`;
}

/** Plan orders for one status tab. */
export function SubscriptionListing({ tab, statuses }: { tab: string; statuses: SubscriptionStatus[] }) {
  const { can } = useAuth();
  const router = useRouter();
  const plans = usePlans();
  const canSeeInvoices = can("billing.view");

  const filters = useMemo<ListingFilter[]>(
    () => [
      { key: "plan", label: "Plan", type: "select", options: (plans.data?.data ?? []).map((p) => ({ value: p.slug, label: p.name })) },
      ...(tab === "active" || tab === "all"
        ? [
            {
              key: "ending",
              label: "Ends Within",
              type: "select" as const,
              options: [
                { value: "7", label: "7 Days" },
                { value: "30", label: "30 Days" },
                { value: "60", label: "60 Days" },
              ],
            },
          ]
        : []),
    ],
    [plans.data, tab],
  );

  const columns = useMemo<ListingColumn<AdminSubscription>[]>(
    () => [
      {
        id: "place",
        header: "Business",
        hideable: false,
        cell: (s) => (
          <Link href={subscriptionUrl(s.id)} className="subscription-cell flex min-w-0 flex-col">
            <span className="line-clamp-2 font-medium hover:underline">{s.business?.name ?? "Business removed"}</span>
            {s.ordered_by ? <span className="truncate text-xs text-muted-foreground">Ordered by {s.ordered_by.name}</span> : null}
          </Link>
        ),
      },
      { id: "plan", header: "Plan", cell: (s) => <span className="text-sm whitespace-nowrap">{s.plan?.name ?? "—"}</span> },
      {
        id: "status",
        header: "Status",
        cell: (s) => <SubscriptionStatusBadge status={s.status} label={s.status_label} stopping={s.status === "active" && s.cancel_at_period_end} />,
      },
      {
        id: "current_period_end",
        header: "Period Ends",
        sortKey: "current_period_end",
        cell: (s) => <span className="text-sm whitespace-nowrap">{formatDate(s.current_period_end)}</span>,
      },
      {
        id: "price_sen",
        header: "Price",
        sortKey: "price_sen",
        cell: (s) => (
          <span className="text-sm whitespace-nowrap tabular-nums">
            {s.price} <span className="text-muted-foreground">{INTERVAL_LABEL[s.interval].short}</span>
          </span>
        ),
      },
      {
        id: "invoice",
        header: "Latest Invoice",
        cell: (s) =>
          s.invoice ? (
            <span className="subscription-invoice flex flex-col items-start gap-1">
              {canSeeInvoices ? (
                <Link href={invoiceHref(s.invoice)} className="font-mono text-xs hover:underline">
                  {s.invoice.number}
                </Link>
              ) : (
                <span className="font-mono text-xs">{s.invoice.number}</span>
              )}
              <InvoiceRefBadge invoice={s.invoice} />
            </span>
          ) : (
            <span className="text-sm text-muted-foreground">None</span>
          ),
      },
      {
        id: "created_at",
        header: "Ordered",
        sortKey: "created_at",
        hiddenByDefault: true,
        cell: (s) => <span className="text-sm whitespace-nowrap">{formatRelative(s.created_at)}</span>,
      },
    ],
    [canSeeInvoices],
  );

  const extraQuery = useMemo(() => (statuses.length ? { "filter[status]": statuses.join(",") } : undefined), [statuses]);

  return (
    <DataListing<AdminSubscription>
      name={`subscriptions-${tab}`}
      endpoint="admin/billing/subscriptions"
      columns={columns}
      filters={filters}
      extraQuery={extraQuery}
      getRowId={(s) => s.id}
      searchPlaceholder="Search place name"
      defaultSort={tab === "active" ? "current_period_end" : "-created_at"}
      onRowClick={(s) => router.push(subscriptionUrl(s.id))}
      empty={{ title: "No Plans Here", description: "Owners order plans from their place's page on the public site." }}
      rowActions={(s) => <IconAction icon={FolderOpen} label="Open" href={subscriptionUrl(s.id)} />}
    />
  );
}
