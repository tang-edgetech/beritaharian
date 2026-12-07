"use client";

import { useConfirm } from "@/components/confirm-dialog";
import { DataListing, type BulkAction, type ListingColumn, type ListingFilter } from "@/components/data-listing/data-listing";
import { IconAction } from "@/components/icon-action";
import { RouteTabs } from "@/components/route-tabs";
import { StatusBadge } from "@/components/status-badge";
import { api } from "@/lib/api";
import { BANNER_ACTIONS, BANNER_LEVELS, BANNER_STATE, bannerActionLabel, levelOf, tapRate } from "@/lib/banners";
import { formatDate } from "@/lib/format";
import { notify } from "@/lib/notify";
import type { AdminBanner, MessageResponse } from "@cendol/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, Pencil, Power, PowerOff, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";

export function BannerTabs() {
  return (
    <RouteTabs
      label="Home Banners"
      tabs={[
        { href: "/banners", label: "All Banners" },
        { href: "/banners/pinned", label: "Pinned on Sections" },
        { href: "/banners/order", label: "Order" },
      ]}
    />
  );
}

const bulk = (action: "on" | "off" | "delete") => (ids: string[]) => api.post<MessageResponse>("admin/banners/bulk", { action, ids });

/** Every banner, with when it shows and how many taps it got. */
export function BannerListing({ pinnedOnly = false }: { pinnedOnly?: boolean }) {
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["listing"] });

  async function remove(b: AdminBanner) {
    const ok = await confirm({ title: `Delete “${b.title}”?`, description: "The banner and its picture are deleted. To stop it for now, switch it off instead.", confirmLabel: "Delete", danger: true });
    if (!ok) return;
    try {
      notify.success((await api.delete<MessageResponse>(`admin/banners/${b.id}`)).message);
      await refresh();
    } catch (error) {
      notify.error(error);
    }
  }

  async function toggle(b: AdminBanner) {
    try {
      notify.success((await bulk(b.is_active ? "off" : "on")([b.id])).message);
      await refresh();
    } catch (error) {
      notify.error(error);
    }
  }

  const filters = useMemo<ListingFilter[]>(
    () => [
      ...(pinnedOnly ? [] : [{ key: "level", label: "Home Level", type: "select" as const, options: BANNER_LEVELS.map((l) => ({ value: l.value, label: l.label })) }]),
      { key: "state", label: "Status", type: "select", options: Object.entries(BANNER_STATE).map(([value, s]) => ({ value, label: s.label })) },
      { key: "action", label: "On Tap", type: "select", options: BANNER_ACTIONS.map((a) => ({ value: a.value, label: a.label })) },
    ],
    [pinnedOnly],
  );

  const columns = useMemo<ListingColumn<AdminBanner>[]>(
    () => [
      {
        id: "banner",
        header: "Banner",
        hideable: false,
        cell: (b) => (
          <Link href={`/banners/${b.id}`} className="banner-cell flex min-w-0 items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {b.image?.thumb ? <img src={b.image.thumb} alt="" className="h-12 w-28 shrink-0 rounded-md border object-cover" /> : <span className="h-12 w-28 shrink-0 rounded-md border bg-muted" />}
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-medium hover:underline">{b.title}</span>
              <span className="truncate text-xs text-muted-foreground">{bannerActionLabel(b)}</span>
              {b.business ? <span className="truncate text-xs text-muted-foreground">For {b.business.name}</span> : null}
            </span>
          </Link>
        ),
      },
      {
        id: "state",
        header: "Status",
        cell: (b) => (
          <span className="flex flex-wrap items-center gap-1">
            {b.section ? <StatusBadge tone="warning">Pinned: {b.section}</StatusBadge> : <StatusBadge tone={b.level === "premium" ? "warning" : "neutral"}>{levelOf(b.level).label}</StatusBadge>}
            <StatusBadge tone={BANNER_STATE[b.state].tone}>{BANNER_STATE[b.state].label}</StatusBadge>
            {b.is_sponsored ? <StatusBadge tone="neutral">Sponsored</StatusBadge> : null}
          </span>
        ),
      },
      {
        id: "when",
        header: "Shows",
        sortKey: "starts_at",
        cell: (b) => (
          <span className="text-sm whitespace-nowrap">
            {b.starts_at ? formatDate(b.starts_at) : "Now"} – {b.ends_at ? formatDate(b.ends_at) : "no end"}
          </span>
        ),
      },
      { id: "position", header: "Order", sortKey: "position", cell: (b) => <span className="text-sm tabular-nums">{b.position}</span> },
      { id: "views", header: "Views", sortKey: "views", cell: (b) => <span className="text-sm tabular-nums">{b.views.toLocaleString()}</span> },
      { id: "clicks", header: "Taps", sortKey: "clicks", cell: (b) => <span className="text-sm tabular-nums">{b.clicks.toLocaleString()}</span> },
      { id: "rate", header: "Tap Rate", cell: (b) => <span className="text-sm tabular-nums" title="Taps per 100 views">{tapRate(b)}</span> },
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
      confirm: (n) => ({ title: `Delete ${n} ${n === 1 ? "banner" : "banners"}?`, description: "The banners and their pictures are deleted. This can't be undone.", confirmLabel: "Delete", danger: true }),
      run: bulk("delete"),
    },
  ];

  return (
    <DataListing<AdminBanner>
      name={pinnedOnly ? "banners-pinned" : "banners"}
      endpoint="admin/banners"
      extraQuery={pinnedOnly ? { "filter[placement]": "sections" } : undefined}
      columns={columns}
      filters={filters}
      getRowId={(b) => b.id}
      searchPlaceholder="Search titles and links"
      defaultSort="position"
      bulkActions={bulkActions}
      empty={{ title: "No Banners Yet", description: "Add a banner. Premium ones run in the slider at the top of the home page." }}
      rowActions={(b) => (
        <>
          {b.href ? <IconAction icon={Eye} label="Try the Link" onClick={() => window.open(b.href ?? "", "_blank", "noopener")} /> : null}
          <IconAction icon={b.is_active ? EyeOff : Power} label={b.is_active ? "Switch off" : "Switch on"} onClick={() => toggle(b)} />
          <IconAction icon={Pencil} label="Edit" href={`/banners/${b.id}`} />
          <IconAction icon={Trash2} label="Delete" danger onClick={() => remove(b)} />
        </>
      )}
    />
  );
}
