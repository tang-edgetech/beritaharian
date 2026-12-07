"use client";

import { SortableList } from "@/components/sortable-list";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { notify } from "@/lib/notify";
import { placementWhere } from "@/lib/sales";
import type { AdminPlacement, MessageResponse } from "@cendol/api-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { dateRange, placementUrl } from "./placement-listing";

interface Group {
  key: string;
  title: string;
  where: string | null;
  items: AdminPlacement[];
}

const QUERY_KEY = ["placements-showing-now"];

function groupBySlot(rows: AdminPlacement[]): Group[] {
  const groups = new Map<string, Group>();
  for (const p of rows) {
    const where = placementWhere(p);
    const key = `${p.slot?.slug ?? "none"}|${p.sector?.slug ?? ""}|${p.area?.slug ?? ""}`;
    if (!groups.has(key)) groups.set(key, { key, title: p.slot?.name ?? "No slot", where, items: [] });
    groups.get(key)!.items.push(p);
  }
  return [...groups.values()];
}

/** Bookings on the site today, grouped by slot (and sector or area), dragged into the order they show in. */
export function ShowingNowOrder() {
  const { can } = useAuth();
  const canOrder = can("placements.manage");
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: QUERY_KEY,
    queryFn: () => api.get<{ data: AdminPlacement[] }>("admin/billing/placements", { "filter[queue]": "live", sort: "position", per_page: 100 }).then((r) => r.data),
  });

  async function reorder(group: Group, items: AdminPlacement[]) {
    queryClient.setQueryData<AdminPlacement[]>(QUERY_KEY, (old) => {
      if (!old) return old;
      const others = old.filter((p) => !group.items.some((g) => g.id === p.id));
      return [...others, ...items];
    });
    try {
      notify.success((await api.put<MessageResponse>("admin/billing/placements/order", { ids: items.map((p) => p.id) })).message);
      await queryClient.invalidateQueries({ queryKey: ["listing"] });
    } catch (error) {
      notify.error(error);
      await queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    }
  }

  const groups = query.data ? groupBySlot(query.data) : [];

  return (
    <section id="showing-now" className="showing-now panel-card flex flex-col gap-4" aria-labelledby="showing-now-title">
      <div>
        <h2 id="showing-now-title" className="panel-card-title">
          Order on the Site
        </h2>
        <p className="panel-card-description">
          {canOrder ? "Drag bookings within a slot to set the order they show in today. The first shows first." : "The order bookings show in today, within each slot."}
        </p>
      </div>
      {query.isPending ? (
        <Skeleton className="h-32 w-full rounded-xl" />
      ) : query.isError ? (
        <p className="text-sm">{query.error.message}</p>
      ) : !groups.length ? (
        <p className="text-sm text-muted-foreground">Nothing is showing today.</p>
      ) : (
        <div className="showing-now-groups grid gap-4 md:grid-cols-2">
          {groups.map((group) => (
            <div key={group.key} className="showing-now-group flex min-w-0 flex-col gap-2">
              <h3 className="showing-now-group-title text-sm font-semibold">
                {group.title}
                {group.where ? <span className="font-normal text-muted-foreground"> · {group.where}</span> : null}
              </h3>
              <SortableList
                items={group.items}
                getId={(p) => p.id}
                handleLabel={(p) => `Move ${p.business?.name ?? "booking"}`}
                disabled={!canOrder || group.items.length < 2}
                onReorder={(items) => reorder(group, items)}
                renderItem={(p) => (
                  <Link href={placementUrl(p.id)} className="showing-now-item flex min-w-0 flex-col py-2 pr-3">
                    <span className="truncate text-sm font-medium hover:underline">{p.business?.name ?? "Place removed"}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {p.headline ? `${p.headline} · ` : ""}until {dateRange(p.ends_on, p.ends_on)} · {p.clicks} clicks
                    </span>
                  </Link>
                )}
              />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
