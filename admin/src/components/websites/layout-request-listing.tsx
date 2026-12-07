"use client";

import { DataListing, type BulkAction, type ListingColumn, type ListingFilter } from "@/components/data-listing/data-listing";
import { IconAction } from "@/components/icon-action";
import { useReasonDialog } from "@/components/reason-dialog";
import { api } from "@/lib/api";
import { formatRelative } from "@/lib/format";
import { REQUEST_STATUS } from "@/lib/websites";
import type { AdminSiteLayoutRequest, MessageResponse, Query, SiteLayoutRequestStatus } from "@cendol/api-client";
import { CircleX, ScanSearch, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { RequestStatusBadge } from "./website-bits";

/** Custom layout requests. Open ones by default; the Status filter shows closed ones too. */
export function LayoutRequestListing() {
  const [askReason, reasonDialog] = useReasonDialog();
  const extraQuery = useMemo<Query>(() => ({}), []);
  const filters = useMemo<ListingFilter[]>(
    () => [
      {
        key: "status",
        label: "Status",
        type: "select",
        options: [{ value: "open", label: "Still Open" }, ...(Object.keys(REQUEST_STATUS) as SiteLayoutRequestStatus[]).map((s) => ({ value: s, label: REQUEST_STATUS[s].label }))],
      },
    ],
    [],
  );

  const columns = useMemo<ListingColumn<AdminSiteLayoutRequest>[]>(
    () => [
      {
        id: "business",
        header: "Business",
        hideable: false,
        cell: (r) => (
          <Link href={`/directory/websites/requests/${r.id}`} className="flex min-w-0 flex-col">
            <span className="font-medium hover:underline">{r.business?.name ?? "Deleted Place"}</span>
            <span className="line-clamp-1 text-xs text-muted-foreground">{r.message}</span>
          </Link>
        ),
      },
      { id: "status", header: "Status", cell: (r) => <RequestStatusBadge status={r.status} /> },
      { id: "plan", header: "Plan", cell: (r) => <span className="text-sm">{r.business?.plan ?? "—"}</span> },
      { id: "quote", header: "Quote", sortKey: "quote_sen", cell: (r) => <span className="text-sm tabular-nums">{r.quote ?? "—"}</span> },
      { id: "requested_by", header: "Asked By", hiddenByDefault: true, cell: (r) => <span className="text-sm">{r.requested_by?.name ?? "—"}</span> },
      { id: "created_at", header: "Asked", sortKey: "created_at", cell: (r) => <span className="text-sm whitespace-nowrap">{formatRelative(r.created_at)}</span> },
      { id: "handled_at", header: "Last Step", sortKey: "handled_at", hiddenByDefault: true, cell: (r) => <span className="text-sm whitespace-nowrap">{r.handled_at ? formatRelative(r.handled_at) : "—"}</span> },
    ],
    [],
  );

  const bulkActions = useMemo<BulkAction[]>(
    () => [
      {
        key: "decline",
        label: "Decline",
        icon: CircleX,
        danger: true,
        run: async (ids) => {
          const note = await askReason({
            title: ids.length === 1 ? "Decline this request?" : `Decline ${ids.length} requests?`,
            description: "Unpaid quote invoices are voided. Owners see your note.",
            label: "Why (the owners will see this)",
            requiredMessage: "Tell the owners why, in a sentence or two.",
            confirmLabel: "Decline",
            danger: true,
          });
          return note === null ? { message: "Nothing changed." } : api.post<MessageResponse>("admin/directory/site-requests/bulk", { action: "decline", ids, note });
        },
      },
      {
        key: "delete",
        label: "Delete",
        icon: Trash2,
        danger: true,
        confirm: (n) => ({
          title: n === 1 ? "Delete this request?" : `Delete ${n} requests?`,
          description: "Requests with a quote waiting or paid are kept, because they're linked to an invoice.",
          confirmLabel: "Delete",
          danger: true,
        }),
        run: (ids) => api.post<MessageResponse>("admin/directory/site-requests/bulk", { action: "delete", ids }),
      },
    ],
    [askReason],
  );

  return (
    <>
      {reasonDialog}
      <DataListing<AdminSiteLayoutRequest>
        name="website-layout-requests"
        endpoint="admin/directory/site-requests"
        columns={columns}
        filters={filters}
        extraQuery={extraQuery}
        getRowId={(r) => r.id}
        searchPlaceholder="Search businesses and requests"
        defaultSort="created_at"
        empty={{ title: "No Requests", description: "Owners ask for a custom layout from My Business › Website on the public site." }}
        bulkActions={bulkActions}
        rowActions={(r) => <IconAction icon={ScanSearch} label="Open" href={`/directory/websites/requests/${r.id}`} />}
      />
    </>
  );
}
