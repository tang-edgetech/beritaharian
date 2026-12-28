"use client";

import { useConfirm } from "@/components/confirm-dialog";
import { DataListing, type BulkAction, type ListingColumn, type ListingFilter } from "@/components/data-listing/data-listing";
import { IconAction } from "@/components/icon-action";
import { StatusBadge } from "@/components/status-badge";
import { api } from "@/lib/api";
import { EVENT_KINDS, EVENT_STATUS, eventUrl, eventWhen, kindLabel } from "@/lib/events";
import { notify } from "@/lib/notify";
import type { AdminEvent, MessageResponse } from "@cendol/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { ClipboardCheck, ExternalLink, EyeOff, Pencil, Send, Star, StarOff, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";

type Action = "publish" | "draft" | "feature" | "unfeature" | "delete";
const bulk = (action: Action) => (ids: string[]) => api.post<MessageResponse>("admin/events/bulk", { action, ids });

/** Events: everything (queue = false), or only the ones businesses sent in that wait for a check (queue = true). */
export function EventListing({ queue = false }: { queue?: boolean }) {
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["listing"] });

  async function run(e: AdminEvent, action: Action) {
    try {
      notify.success((await bulk(action)([e.id])).message);
      await refresh();
    } catch (error) {
      notify.error(error);
    }
  }

  async function remove(e: AdminEvent) {
    const ok = await confirm({ title: `Delete “${e.title}”?`, description: "The event and its cover are deleted, and it comes off the website. To hide it for now, take it down to drafts instead.", confirmLabel: "Delete", danger: true });
    if (ok) await run(e, "delete");
  }

  const filters = useMemo<ListingFilter[]>(
    () => [
      ...(queue ? [] : [{ key: "status", label: "Status", type: "select" as const, options: Object.entries(EVENT_STATUS).map(([value, s]) => ({ value, label: s.label })) }]),
      { key: "when", label: "When", type: "select", options: [{ value: "upcoming", label: "Coming Up" }, { value: "past", label: "Ended" }] },
      { key: "kind", label: "Kind", type: "select", options: EVENT_KINDS },
      ...(queue ? [] : [{ key: "featured", label: "Featured", type: "select" as const, options: [{ value: "1", label: "Featured" }, { value: "0", label: "Not Featured" }] }]),
    ],
    [queue],
  );

  const columns = useMemo<ListingColumn<AdminEvent>[]>(
    () => [
      {
        id: "event",
        header: "Event",
        hideable: false,
        sortKey: "title",
        cell: (e) => (
          <Link href={`/events/${e.id}`} className="event-cell flex min-w-0 items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {e.cover?.thumb ? <img src={e.cover.thumb} alt="" className="h-12 w-16 shrink-0 rounded-md border object-cover" /> : <span className="h-12 w-16 shrink-0 rounded-md border bg-muted" />}
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-medium hover:underline">{e.title}</span>
              <span className="truncate text-xs text-muted-foreground">
                {kindLabel(e.kind)}
                {e.business ? ` · by ${e.business.name}` : e.organiser_name ? ` · by ${e.organiser_name}` : ""}
              </span>
            </span>
          </Link>
        ),
      },
      {
        id: "status",
        header: "Status",
        cell: (e) => (
          <span className="flex flex-wrap items-center gap-1">
            <StatusBadge tone={EVENT_STATUS[e.status].tone}>{EVENT_STATUS[e.status].label}</StatusBadge>
            {e.is_featured ? <StatusBadge tone="good">Featured</StatusBadge> : null}
            {e.is_over ? <StatusBadge tone="neutral">Ended</StatusBadge> : null}
          </span>
        ),
      },
      { id: "when", header: "When", sortKey: "starts_at", cell: (e) => <span className="text-sm whitespace-nowrap">{eventWhen(e.starts_at, e.ends_at)}</span> },
      { id: "where", header: "Where", cell: (e) => <span className="text-sm">{[e.venue_name, e.area?.name].filter(Boolean).join(", ") || "—"}</span> },
      {
        id: "from",
        header: "Sent By",
        cell: (e) => <span className="text-sm">{e.submitted_by ? `${e.submitted_by.name}${e.submitted_by.is_staff ? "" : " (business)"}` : "—"}</span>,
      },
      { id: "views", header: "Views", sortKey: "views", cell: (e) => <span className="text-sm tabular-nums">{e.views.toLocaleString()}</span> },
      { id: "clicks", header: "Button Taps", sortKey: "cta_clicks", cell: (e) => <span className="text-sm tabular-nums">{e.cta_clicks.toLocaleString()}</span> },
      { id: "updated", header: "Changed", sortKey: "updated_at", hiddenByDefault: true, cell: (e) => <span className="text-sm whitespace-nowrap">{e.updated_at ? new Date(e.updated_at).toLocaleDateString("en-MY") : "—"}</span> },
    ],
    [],
  );

  const bulkActions: BulkAction[] = [
    { key: "publish", label: "Publish", icon: Send, run: bulk("publish") },
    ...(queue
      ? []
      : [
          { key: "draft", label: "Take Down to Drafts", icon: EyeOff, run: bulk("draft") },
          { key: "feature", label: "Feature", icon: Star, run: bulk("feature") },
          { key: "unfeature", label: "Stop Featuring", icon: StarOff, run: bulk("unfeature") },
        ]),
    {
      key: "delete",
      label: "Delete",
      icon: Trash2,
      danger: true,
      confirm: (n) => ({ title: `Delete ${n} ${n === 1 ? "event" : "events"}?`, description: "They come off the website and their covers are deleted. This can't be undone.", confirmLabel: "Delete", danger: true }),
      run: bulk("delete"),
    },
  ];

  return (
    <DataListing<AdminEvent>
      name={queue ? "events-queue" : "events"}
      endpoint="admin/events"
      columns={columns}
      filters={filters}
      extraQuery={queue ? { "filter[status]": "pending" } : undefined}
      getRowId={(e) => e.id}
      searchPlaceholder="Search events, venues and organisers"
      defaultSort={queue ? "updated_at" : "-updated_at"}
      bulkActions={bulkActions}
      empty={
        queue
          ? { title: "Nothing to Check", description: "Events businesses send in from My Business wait here until someone publishes them or sends them back." }
          : { title: "No Events Yet", description: "Add an event: a short write-up with a cover, the date and place, and a button to sign up, buy tickets or find out more." }
      }
      rowActions={(e) => (
        <>
          {e.status === "pending" ? <IconAction icon={ClipboardCheck} label="Check it" href={`/events/${e.id}`} /> : null}
          {e.status === "published" ? (
            <>
              <IconAction icon={e.is_featured ? StarOff : Star} label={e.is_featured ? "Stop featuring" : "Feature"} onClick={() => run(e, e.is_featured ? "unfeature" : "feature")} />
              <IconAction icon={ExternalLink} label="See it on the website" href={eventUrl(e.slug)} />
            </>
          ) : null}
          <IconAction icon={Pencil} label="Edit" href={`/events/${e.id}`} />
          <IconAction icon={Trash2} label="Delete" danger onClick={() => remove(e)} />
        </>
      )}
    />
  );
}
