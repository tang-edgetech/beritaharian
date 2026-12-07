"use client";

import { BannerTabs } from "@/components/banners/banner-listing";
import { IconAction } from "@/components/icon-action";
import { PageHeader } from "@/components/page-header";
import { SortableList } from "@/components/sortable-list";
import { StatusBadge } from "@/components/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { BANNER_LEVELS, BANNER_STATE, bannerActionLabel } from "@/lib/banners";
import { notify } from "@/lib/notify";
import type { AdminBanner, BannerLevel, MessageResponse } from "@cendol/api-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil } from "lucide-react";

const KEY = ["banner-order"];

/** Drag banners into order, one list per level (premium always shows before standard, standard before basic). */
export default function BannerOrderPage() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: KEY,
    queryFn: () => api.get<{ data: AdminBanner[] }>("admin/banners", { sort: "position", per_page: 100 }).then((r) => r.data.filter((b) => b.state !== "ended")),
  });

  async function reorder(level: BannerLevel, items: AdminBanner[]) {
    queryClient.setQueryData<AdminBanner[]>(KEY, (all) => [...(all ?? []).filter((b) => b.level !== level), ...items]);
    try {
      notify.success((await api.put<MessageResponse>("admin/banners/order", { ids: items.map((b) => b.id) })).message);
      await queryClient.invalidateQueries({ queryKey: ["listing", "banners"] });
    } catch (error) {
      notify.error(error);
      await queryClient.invalidateQueries({ queryKey: KEY });
    }
  }

  return (
    <>
      <PageHeader back="/banners" backLabel="All banners" title="Banner order" description="Drag to set the order inside each level. The top one shows first. Ended banners aren't listed." />
      <BannerTabs />
      {query.isPending ? (
        <Skeleton className="h-72 w-full rounded-xl" />
      ) : query.isError ? (
        <p className="panel-card">{query.error.message}</p>
      ) : (
        <div className="flex flex-col gap-6">
          {BANNER_LEVELS.map((level) => {
            const items = query.data.filter((b) => b.level === level.value);
            return (
              <section key={level.value} className="banner-order-level flex flex-col gap-2" aria-labelledby={`order-${level.value}`}>
                <div>
                  <h2 id={`order-${level.value}`} className="panel-card-title">
                    {level.label}
                  </h2>
                  <p className="panel-card-description">{level.hint}</p>
                </div>
                {items.length ? (
                  <SortableList
                    items={items}
                    getId={(b) => b.id}
                    handleLabel={(b) => `Move ${b.title}`}
                    onReorder={(next) => reorder(level.value, next)}
                    renderItem={(b) => (
                      <div className="banner-order-row flex flex-1 items-center gap-3 py-2 pr-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {b.image?.thumb ? <img src={b.image.thumb} alt="" className="h-12 w-28 shrink-0 rounded-md border object-cover" /> : <span className="h-12 w-28 shrink-0 rounded-md border bg-muted" />}
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate font-medium">{b.title}</span>
                          <span className="truncate text-xs text-muted-foreground">{bannerActionLabel(b)}</span>
                        </span>
                        <StatusBadge tone={BANNER_STATE[b.state].tone}>{BANNER_STATE[b.state].label}</StatusBadge>
                        <IconAction icon={Pencil} label="Edit" href={`/banners/${b.id}`} />
                      </div>
                    )}
                  />
                ) : (
                  <p className="panel-card text-sm text-muted-foreground">No {level.label.toLowerCase()} banners.</p>
                )}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
