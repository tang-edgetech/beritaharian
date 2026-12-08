"use client";

import { MoneyText } from "@/components/billing/money-text";
import { DataListing, type BulkAction, type ListingColumn, type ListingFilter } from "@/components/data-listing/data-listing";
import { IconAction } from "@/components/icon-action";
import { StatusBadge } from "@/components/status-badge";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { CHECKOUT_TONE, onlinePaymentUrl } from "@/lib/online-payments";
import type { CheckoutStatus, MessageResponse, OnlineCheckout } from "@cendol/api-client";
import { FolderOpen, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";

const FILTERS: ListingFilter[] = [
  { key: "gateway", label: "Gateway", type: "select", options: [{ value: "billplz", label: "Billplz" }, { value: "paypal", label: "PayPal" }] },
  {
    key: "method",
    label: "Method",
    type: "select",
    options: [
      { value: "fpx", label: "FPX Online Banking" },
      { value: "card", label: "Card" },
      { value: "duitnow_qr", label: "DuitNow QR" },
      { value: "ewallet", label: "E-Wallet" },
      { value: "paypal", label: "PayPal" },
    ],
  },
  { key: "from", label: "On or After", type: "date" },
  { key: "to", label: "On or Before", type: "date" },
];

export function CheckoutStatusBadge({ checkout }: { checkout: Pick<OnlineCheckout, "status" | "status_label"> }) {
  return <StatusBadge tone={CHECKOUT_TONE[checkout.status]}>{checkout.status_label}</StatusBadge>;
}

/** Pay-online attempts for one status tab. */
export function OnlinePaymentListing({ tab, statuses }: { tab: string; statuses: CheckoutStatus[] }) {
  const { can } = useAuth();
  const router = useRouter();

  const columns = useMemo<ListingColumn<OnlineCheckout>[]>(
    () => [
      {
        id: "created_at",
        header: "Started",
        sortKey: "created_at",
        hideable: false,
        cell: (c) => (
          <Link href={onlinePaymentUrl(c.id)} className="online-payment-cell flex min-w-0 flex-col">
            <span className="text-sm font-medium whitespace-nowrap hover:underline">{formatDateTime(c.created_at)}</span>
            {c.payer ? <span className="truncate text-xs text-muted-foreground">{c.payer.name}</span> : null}
          </Link>
        ),
      },
      {
        id: "invoice",
        header: "Invoice",
        cell: (c) =>
          c.invoice ? (
            <span className="online-payment-invoice flex flex-col">
              <Link href={`/billing/invoices/${c.invoice.id}/details`} className="font-mono text-xs hover:underline">
                {c.invoice.number}
              </Link>
              {c.invoice.customer ? <span className="truncate text-xs text-muted-foreground">{c.invoice.customer.name}</span> : null}
            </span>
          ) : (
            "—"
          ),
      },
      {
        id: "method",
        header: "Method",
        cell: (c) => (
          <span className="flex flex-col text-sm">
            <span>{c.method_label}</span>
            <span className="text-xs text-muted-foreground">{c.gateway_label}</span>
          </span>
        ),
      },
      { id: "status", header: "Status", cell: (c) => <CheckoutStatusBadge checkout={c} /> },
      { id: "reference", header: "Gateway Reference", hiddenByDefault: true, cell: (c) => <span className="font-mono text-xs">{c.gateway_txn ?? c.gateway_ref ?? "—"}</span> },
      { id: "paid_at", header: "Paid", sortKey: "paid_at", hiddenByDefault: tab !== "paid", cell: (c) => <span className="text-sm whitespace-nowrap">{c.paid_at ? formatDateTime(c.paid_at) : "—"}</span> },
      {
        id: "amount",
        header: "Amount",
        sortKey: "amount",
        className: "text-right",
        cell: (c) => <MoneyText sen={c.paid_sen ?? c.amount_sen} />,
      },
    ],
    [tab],
  );

  const bulkActions: BulkAction[] = can("billing.manage")
    ? [
        {
          key: "recheck",
          label: "Check Again",
          icon: RefreshCw,
          confirm: (n) => ({
            title: `Check ${n} ${n === 1 ? "Payment" : "Payments"} with the Gateway?`,
            description: "Asks Billplz or PayPal whether the money arrived. Any payment found is recorded with its receipt straight away.",
            confirmLabel: "Check Again",
          }),
          run: (ids) => api.post<MessageResponse>("admin/billing/online-payments/bulk", { action: "recheck", ids }),
        },
      ]
    : [];

  const extraQuery = useMemo(() => (statuses.length ? { "filter[status]": statuses.join(",") } : undefined), [statuses]);

  return (
    <DataListing<OnlineCheckout>
      name={`online-payments-${tab}`}
      endpoint="admin/billing/online-payments"
      columns={columns}
      filters={FILTERS}
      extraQuery={extraQuery}
      getRowId={(c) => c.id}
      searchPlaceholder="Search by invoice, customer, payer or gateway reference"
      defaultSort="-created_at"
      bulkActions={bulkActions}
      canSelectRow={(c) => c.can_recheck}
      onRowClick={(c) => router.push(onlinePaymentUrl(c.id))}
      empty={{ title: tab === "review" ? "Nothing Needs Review" : "No Online Payments Here", description: "Owners pay invoices online from their business page on the public site." }}
      rowActions={(c) => <IconAction icon={FolderOpen} label="Open" href={onlinePaymentUrl(c.id)} />}
    />
  );
}
