"use client";

import { DataListing, type BulkAction, type ListingColumn, type ListingFilter } from "@/components/data-listing/data-listing";
import { IconAction } from "@/components/icon-action";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatRelative } from "@/lib/format";
import { placementWhere, SALES_VIEW, useSlots } from "@/lib/sales";
import type { AdminPlacement, PlacementQueue } from "@cendol/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { Check, FolderOpen } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { PlacementStatusBadge } from "./sales-badges";

export function placementUrl(id: string): string {
  return `/billing/promotions/${id}`;
}

/** Date range in short form: "3 Dec – 9 Dec 2026". */
export function dateRange(from: string, to: string): string {
  return from === to ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`;
}

/** Promotion bookings for one queue tab. */
export function PlacementListing({ queue }: { queue: PlacementQueue }) {
  const { can } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const slots = useSlots(SALES_VIEW.some((p) => can(p)));

  const filters = useMemo<ListingFilter[]>(
    () => [
      ...(slots.data?.length ? [{ key: "slot", label: "Slot", type: "select" as const, options: slots.data.map((s) => ({ value: s.slug, label: s.name })) }] : []),
      { key: "from", label: "Running on or After", type: "date" },
      { key: "to", label: "Running on or Before", type: "date" },
    ],
    [slots.data],
  );

  const columns = useMemo<ListingColumn<AdminPlacement>[]>(
    () => [
      {
        id: "place",
        header: "Business",
        hideable: false,
        cell: (p) => (
          <Link href={placementUrl(p.id)} className="placement-cell flex min-w-0 flex-col">
            <span className="line-clamp-2 font-medium hover:underline">{p.business?.name ?? "Business removed"}</span>
            {p.ordered_by ? <span className="truncate text-xs text-muted-foreground">Booked by {p.ordered_by.name}</span> : null}
          </Link>
        ),
      },
      {
        id: "slot",
        header: "Slot",
        cell: (p) => (
          <span className="placement-slot flex flex-col text-sm">
            <span>{p.slot?.name ?? "—"}</span>
            {placementWhere(p) ? <span className="text-xs text-muted-foreground">{placementWhere(p)}</span> : null}
          </span>
        ),
      },
      {
        id: "starts_on",
        header: "Dates",
        sortKey: "starts_on",
        cell: (p) => (
          <span className="placement-dates flex flex-col text-sm whitespace-nowrap">
            <span>{dateRange(p.starts_on, p.ends_on)}</span>
            <span className="text-xs text-muted-foreground">
              {p.days} {p.days === 1 ? "day" : "days"}
            </span>
          </span>
        ),
      },
      {
        id: "headline",
        header: "Text",
        cell: (p) => (p.headline ? <span className="line-clamp-2 max-w-64 text-sm">{p.headline}</span> : <span className="text-sm text-muted-foreground">—</span>),
      },
      {
        id: "price",
        header: "Price",
        cell: (p) => (
          <span className="flex flex-col text-sm whitespace-nowrap tabular-nums">
            {p.price}
            {p.discount ? <span className="text-xs text-muted-foreground">{p.discount} plan discount</span> : null}
          </span>
        ),
      },
      { id: "status", header: "Status", cell: (p) => <PlacementStatusBadge stage={p.stage} label={p.status_label} /> },
      { id: "clicks", header: "Clicks", sortKey: "clicks", hiddenByDefault: queue !== "live" && queue !== "ended", cell: (p) => <span className="text-sm tabular-nums">{p.clicks}</span> },
      {
        id: "created_at",
        header: "Booked",
        sortKey: "created_at",
        hiddenByDefault: true,
        cell: (p) => <span className="text-sm whitespace-nowrap">{formatRelative(p.created_at)}</span>,
      },
    ],
    [queue],
  );

  const bulkActions: BulkAction[] =
    queue === "review" && can("placements.manage")
      ? [
          {
            key: "approve",
            label: "Approve",
            icon: Check,
            confirm: (n) => ({
              title: `Approve ${n} ${n === 1 ? "Booking" : "Bookings"}?`,
              description: "Each owner gets an invoice by email. A booking only runs once its invoice is paid. Bookings already checked, or whose dates have passed, are skipped.",
              confirmLabel: "Approve and Invoice",
            }),
            run: async (ids) => {
              const result = await api.post<{ message: string }>("admin/billing/placements/bulk", { action: "approve", ids });
              await queryClient.invalidateQueries({ queryKey: ["sales-summary"] });
              return result;
            },
          },
        ]
      : [];

  const extraQuery = useMemo(() => (queue === "all" ? undefined : { "filter[queue]": queue }), [queue]);

  return (
    <DataListing<AdminPlacement>
      name={`placements-${queue}`}
      endpoint="admin/billing/placements"
      columns={columns}
      filters={filters}
      extraQuery={extraQuery}
      getRowId={(p) => p.id}
      searchPlaceholder="Search place or text"
      defaultSort={queue === "ended" || queue === "closed" || queue === "all" ? "-created_at" : "starts_on"}
      bulkActions={bulkActions}
      onRowClick={(p) => router.push(placementUrl(p.id))}
      empty={{ title: "No Bookings Here", description: "Owners book promotions from their place's page on the public site." }}
      rowActions={(p) => <IconAction icon={FolderOpen} label="Open" href={placementUrl(p.id)} />}
    />
  );
}
