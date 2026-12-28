"use client";

import { useConfirm } from "@/components/confirm-dialog";
import { DataListing, type BulkAction, type ListingColumn, type ListingFilter } from "@/components/data-listing/data-listing";
import { IconAction } from "@/components/icon-action";
import { RouteTabs } from "@/components/route-tabs";
import { StatusBadge } from "@/components/status-badge";
import { api } from "@/lib/api";
import { BANNER_STATE } from "@/lib/banners";
import { formatDate } from "@/lib/format";
import { kindOf, MARQUEE_KINDS, marqueeActionLabel } from "@/lib/marquee";
import { notify } from "@/lib/notify";
import type { AdminMarqueeItem, MessageResponse } from "@cendol/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, Pencil, Power, PowerOff, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";

export function MarqueeTabs() {
  return (
    <RouteTabs
      label="Moving Text"
      tabs={[
        { href: "/marquee", label: "All Lines" },
        { href: "/marquee/order", label: "Running Order" },
      ]}
    />
  );
}

const bulk = (action: "on" | "off" | "delete") => (ids: string[]) => api.post<MessageResponse>("admin/marquee/bulk", { action, ids });

/** Every marquee line, with when it runs and how many taps it got. */
export function MarqueeListing() {
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["listing", "marquee"] });

  async function remove(m: AdminMarqueeItem) {
    const ok = await confirm({ title: "Delete this line?", description: `“${m.text}” is deleted. To stop it for now, switch it off instead.`, confirmLabel: "Delete", danger: true });
    if (!ok) return;
    try {
      notify.success((await api.delete<MessageResponse>(`admin/marquee/${m.id}`)).message);
      await refresh();
    } catch (error) {
      notify.error(error);
    }
  }

  async function toggle(m: AdminMarqueeItem) {
    try {
      notify.success((await bulk(m.is_active ? "off" : "on")([m.id])).message);
      await refresh();
    } catch (error) {
      notify.error(error);
    }
  }

  const filters = useMemo<ListingFilter[]>(
    () => [
      { key: "kind", label: "Kind", type: "select", options: MARQUEE_KINDS.map((k) => ({ value: k.value, label: k.label })) },
      { key: "state", label: "Status", type: "select", options: Object.entries(BANNER_STATE).map(([value, s]) => ({ value, label: s.label })) },
    ],
    [],
  );

  const columns = useMemo<ListingColumn<AdminMarqueeItem>[]>(
    () => [
      {
        id: "line",
        header: "Line",
        hideable: false,
        cell: (m) => {
          const kind = kindOf(m.kind);
          return (
            <Link href={`/marquee/${m.id}`} className="marquee-cell flex min-w-0 items-start gap-3">
              <kind.icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="flex min-w-0 flex-col">
                <span className="line-clamp-2 font-medium hover:underline">{m.text}</span>
                <span className="truncate text-xs text-muted-foreground">{marqueeActionLabel(m)}</span>
                {m.business ? <span className="truncate text-xs text-muted-foreground">For {m.business.name}</span> : null}
              </span>
            </Link>
          );
        },
      },
      {
        id: "state",
        header: "Status",
        cell: (m) => (
          <span className="flex flex-wrap items-center gap-1">
            <StatusBadge tone={kindOf(m.kind).tone}>{kindOf(m.kind).label}</StatusBadge>
            <StatusBadge tone={BANNER_STATE[m.state].tone}>{BANNER_STATE[m.state].label}</StatusBadge>
            {m.is_sponsored ? <StatusBadge tone="neutral">Sponsored</StatusBadge> : null}
          </span>
        ),
      },
      {
        id: "when",
        header: "Runs",
        sortKey: "starts_at",
        cell: (m) => (
          <span className="text-sm whitespace-nowrap">
            {m.starts_at ? formatDate(m.starts_at) : "Now"} – {m.ends_at ? formatDate(m.ends_at) : "no end"}
          </span>
        ),
      },
      { id: "position", header: "Order", sortKey: "position", cell: (m) => <span className="text-sm tabular-nums">{m.position}</span> },
      { id: "clicks", header: "Taps", sortKey: "clicks", cell: (m) => <span className="text-sm tabular-nums">{m.clicks.toLocaleString()}</span> },
    ],
    [],
  );

  const bulkActions: BulkAction[] = [
    { key: "on", label: "Switch On", icon: Power, run: bulk("on") },
    { key: "off", label: "Switch Off", icon: PowerOff, run: bulk("off") },
    {
      key: "delete",
      label: "Delete",
      icon: Trash2,
      danger: true,
      confirm: (n) => ({ title: `Delete ${n} ${n === 1 ? "line" : "lines"}?`, description: "This can't be undone.", confirmLabel: "Delete", danger: true }),
      run: bulk("delete"),
    },
  ];

  return (
    <DataListing<AdminMarqueeItem>
      name="marquee"
      endpoint="admin/marquee"
      columns={columns}
      filters={filters}
      getRowId={(m) => m.id}
      searchPlaceholder="Search lines and links"
      defaultSort="position"
      bulkActions={bulkActions}
      empty={{ title: "No Moving Text Yet", description: "Add a hot deal, a limited offer or an urgent notice to run under the site header." }}
      rowActions={(m) => (
        <>
          {m.href ? <IconAction icon={Eye} label="Try the Link" onClick={() => window.open(m.href ?? "", "_blank", "noopener")} /> : null}
          <IconAction icon={m.is_active ? EyeOff : Power} label={m.is_active ? "Switch off" : "Switch on"} onClick={() => toggle(m)} />
          <IconAction icon={Pencil} label="Edit" href={`/marquee/${m.id}`} />
          <IconAction icon={Trash2} label="Delete" danger onClick={() => remove(m)} />
        </>
      )}
    />
  );
}
