"use client";

import { MarqueeTabs } from "@/components/marquee/marquee-listing";
import { IconAction } from "@/components/icon-action";
import { PageHeader } from "@/components/page-header";
import { SortableList } from "@/components/sortable-list";
import { StatusBadge } from "@/components/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { BANNER_STATE } from "@/lib/banners";
import { kindOf } from "@/lib/marquee";
import { notify } from "@/lib/notify";
import type { AdminMarqueeItem, MessageResponse } from "@cendol/api-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil } from "lucide-react";

const KEY = ["marquee-order"];

export default function MarqueeOrderPage() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: KEY,
    queryFn: () => api.get<{ data: AdminMarqueeItem[] }>("admin/marquee", { sort: "position", per_page: 100 }).then((r) => r.data.filter((m) => m.state !== "ended")),
  });

  async function reorder(items: AdminMarqueeItem[]) {
    queryClient.setQueryData(KEY, items);
    try {
      notify.success((await api.put<MessageResponse>("admin/marquee/order", { ids: items.map((m) => m.id) })).message);
      await queryClient.invalidateQueries({ queryKey: ["listing", "marquee"] });
    } catch (error) {
      notify.error(error);
      await queryClient.invalidateQueries({ queryKey: KEY });
    }
  }

  return (
    <>
      <PageHeader back="/marquee" backLabel="All lines" title="Running order" description="Drag to set the order. Urgent lines always run first; up to 12 run at once. Ended lines aren't listed." />
      <MarqueeTabs />
      {query.isPending ? (
        <Skeleton className="h-72 w-full rounded-xl" />
      ) : query.isError ? (
        <p className="panel-card">{query.error.message}</p>
      ) : query.data.length ? (
        <SortableList
          items={query.data}
          getId={(m) => m.id}
          handleLabel={(m) => `Move ${m.text}`}
          onReorder={reorder}
          renderItem={(m) => (
            <div className="marquee-order-row flex flex-1 items-center gap-3 py-2 pr-3">
              <span className="min-w-0 flex-1 truncate font-medium">{m.text}</span>
              <StatusBadge tone={kindOf(m.kind).tone}>{kindOf(m.kind).label}</StatusBadge>
              <StatusBadge tone={BANNER_STATE[m.state].tone}>{BANNER_STATE[m.state].label}</StatusBadge>
              <IconAction icon={Pencil} label="Edit" href={`/marquee/${m.id}`} />
            </div>
          )}
        />
      ) : (
        <p className="panel-card text-sm text-muted-foreground">No marquee lines to order yet.</p>
      )}
    </>
  );
}
