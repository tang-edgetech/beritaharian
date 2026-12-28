"use client";

import { useConfirm } from "@/components/confirm-dialog";
import { DataListing, type BulkAction, type ListingColumn, type ListingFilter } from "@/components/data-listing/data-listing";
import { IconAction } from "@/components/icon-action";
import { StatusBadge } from "@/components/status-badge";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { notify } from "@/lib/notify";
import { POPUP_STATE, POPUP_TRANSITIONS, POPUP_TRIGGERS, frequencySummary, labelOf, tapRate, triggerSummary } from "@/lib/popups";
import type { AdminPopup, MessageResponse } from "@cendol/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { Copy, EyeOff, Pencil, Power, PowerOff, RotateCcw, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";

const bulk = (action: "on" | "off" | "delete" | "reset") => (ids: string[]) => api.post<MessageResponse>("admin/popups/bulk", { action, ids });

/** Every landing popup: when and how it opens, how often, and how readers respond. */
export function PopupListing() {
  const confirm = useConfirm();
  const router = useRouter();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["listing"] });

  async function remove(p: AdminPopup) {
    const ok = await confirm({ title: `Delete “${p.name}”?`, description: "The popup and its picture are deleted. To stop it for now, switch it off instead.", confirmLabel: "Delete", danger: true });
    if (!ok) return;
    try {
      notify.success((await api.delete<MessageResponse>(`admin/popups/${p.id}`)).message);
      await refresh();
    } catch (error) {
      notify.error(error);
    }
  }

  async function toggle(p: AdminPopup) {
    try {
      notify.success((await bulk(p.is_active ? "off" : "on")([p.id])).message);
      await refresh();
    } catch (error) {
      notify.error(error);
    }
  }

  async function copy(p: AdminPopup) {
    try {
      const result = await api.post<{ message: string; data: AdminPopup }>(`admin/popups/${p.id}/copy`);
      notify.success(result.message);
      await refresh();
      router.push(`/popups/${result.data.id}`);
    } catch (error) {
      notify.error(error);
    }
  }

  const filters = useMemo<ListingFilter[]>(
    () => [
      { key: "state", label: "Status", type: "select", options: Object.entries(POPUP_STATE).map(([value, s]) => ({ value, label: s.label })) },
      { key: "trigger", label: "Opens", type: "select", options: POPUP_TRIGGERS.map((o) => ({ value: o.value, label: o.label })) },
    ],
    [],
  );

  const columns = useMemo<ListingColumn<AdminPopup>[]>(
    () => [
      {
        id: "popup",
        header: "Popup",
        hideable: false,
        sortKey: "name",
        cell: (p) => (
          <Link href={`/popups/${p.id}`} className="popup-cell flex min-w-0 items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {p.image?.thumb ? <img src={p.image.thumb} alt="" className="size-12 shrink-0 rounded-md border object-cover" /> : <span className="size-12 shrink-0 rounded-md border bg-muted" />}
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-medium hover:underline">{p.name}</span>
              {p.title ? <span className="truncate text-xs text-muted-foreground">{p.title}</span> : null}
              {p.business ? <span className="truncate text-xs text-muted-foreground">For {p.business.name}</span> : null}
            </span>
          </Link>
        ),
      },
      {
        id: "state",
        header: "Status",
        cell: (p) => (
          <span className="flex flex-wrap items-center gap-1">
            <StatusBadge tone={POPUP_STATE[p.state].tone}>{POPUP_STATE[p.state].label}</StatusBadge>
            {p.is_sponsored ? <StatusBadge tone="neutral">Sponsored</StatusBadge> : null}
          </span>
        ),
      },
      {
        id: "rules",
        header: "Opens",
        cell: (p) => (
          <span className="flex flex-col text-sm">
            <span>{triggerSummary(p.settings)}</span>
            <span className="text-xs text-muted-foreground">
              {frequencySummary(p.settings)} · {labelOf(POPUP_TRANSITIONS, p.settings.transition)}
            </span>
          </span>
        ),
      },
      {
        id: "when",
        header: "Shows",
        sortKey: "starts_at",
        cell: (p) => (
          <span className="text-sm whitespace-nowrap">
            {p.starts_at ? formatDate(p.starts_at) : "Now"} – {p.ends_at ? formatDate(p.ends_at) : "no end"}
          </span>
        ),
      },
      { id: "priority", header: "Priority", sortKey: "priority", cell: (p) => <span className="text-sm tabular-nums">{p.priority}</span> },
      { id: "views", header: "Views", sortKey: "views", cell: (p) => <span className="text-sm tabular-nums">{p.views.toLocaleString()}</span> },
      { id: "clicks", header: "Taps", sortKey: "clicks", cell: (p) => <span className="text-sm tabular-nums">{p.clicks.toLocaleString()}</span> },
      { id: "closes", header: "Closed", sortKey: "closes", cell: (p) => <span className="text-sm tabular-nums">{p.closes.toLocaleString()}</span> },
      { id: "rate", header: "Tap Rate", cell: (p) => <span className="text-sm tabular-nums" title="Taps per 100 views">{tapRate(p)}</span> },
    ],
    [],
  );

  const bulkActions: BulkAction[] = [
    { key: "on", label: "Switch On", icon: Power, run: bulk("on") },
    { key: "off", label: "Switch Off", icon: PowerOff, run: bulk("off") },
    {
      key: "reset",
      label: "Count From Zero",
      icon: RotateCcw,
      confirm: (n) => ({ title: `Count ${n === 1 ? "this popup" : `${n} popups`} from zero?`, description: "Views, taps and closes go back to 0. Readers who already saw it are not affected.", confirmLabel: "Count From Zero" }),
      run: bulk("reset"),
    },
    {
      key: "delete",
      label: "Delete",
      icon: Trash2,
      danger: true,
      confirm: (n) => ({ title: `Delete ${n} ${n === 1 ? "popup" : "popups"}?`, description: "The popups and their pictures are deleted. This can't be undone.", confirmLabel: "Delete", danger: true }),
      run: bulk("delete"),
    },
  ];

  return (
    <DataListing<AdminPopup>
      name="popups"
      endpoint="admin/popups"
      columns={columns}
      filters={filters}
      getRowId={(p) => p.id}
      searchPlaceholder="Search names, titles and links"
      defaultSort="-priority"
      bulkActions={bulkActions}
      empty={{ title: "No Popups Yet", description: "Add a popup: a picture advert that opens over the website, with its own look, timing and how-often rules." }}
      rowActions={(p) => (
        <>
          <IconAction icon={p.is_active ? EyeOff : Power} label={p.is_active ? "Switch off" : "Switch on"} onClick={() => toggle(p)} />
          <IconAction icon={Copy} label="Make a copy" onClick={() => copy(p)} />
          <IconAction icon={Pencil} label="Edit" href={`/popups/${p.id}`} />
          <IconAction icon={Trash2} label="Delete" danger onClick={() => remove(p)} />
        </>
      )}
    />
  );
}
