"use client";

import { useConfirm } from "@/components/confirm-dialog";
import { SectorIcon } from "@/components/directory/sector-icon";
import { IconAction } from "@/components/icon-action";
import { PageHeader } from "@/components/page-header";
import { SortableList } from "@/components/sortable-list";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { groupSectors, useSectors } from "@/lib/directory";
import { CATEGORY_COLORS } from "@/lib/news";
import { notify } from "@/lib/notify";
import type { AdminSector, MessageResponse } from "@cendol/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";

/** Main categories (Food & drink, Services…) and their sub-categories (Bakery, Plumber…), each list in its own drag order. */
export default function CategoriesPage() {
  const query = useSectors();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const groups = groupSectors(query.data ?? []);

  /** Saves the new order of one list (the main categories, or one main category's sub-categories). */
  async function reorder(items: AdminSector[]) {
    const order = new Map(items.map((s, i) => [s.slug, i]));
    queryClient.setQueryData<AdminSector[]>(["directory-sectors"], (list) =>
      list?.map((s) => (order.has(s.slug) ? { ...s, position: order.get(s.slug)! } : s)).sort((a, b) => a.position - b.position),
    );
    try {
      notify.success((await api.put<MessageResponse>("admin/directory/sectors/order", { slugs: items.map((s) => s.slug) })).message);
    } catch (error) {
      notify.error(error);
      await queryClient.invalidateQueries({ queryKey: ["directory-sectors"] });
    }
  }

  async function remove(sector: AdminSector) {
    const ok = await confirm({
      title: `Delete “${sector.name}”?`,
      description: "Only categories with no places and no sub-categories can be deleted. To hide one instead, turn off “Show on the site”.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    try {
      notify.success((await api.delete<MessageResponse>(`admin/directory/sectors/${sector.slug}`)).message);
      await queryClient.invalidateQueries({ queryKey: ["directory-sectors"] });
    } catch (error) {
      notify.error(error);
    }
  }

  const row = (s: AdminSector, sub: boolean) => {
    const blocked = Boolean(s.places_count) || Boolean(s.children_count);
    return (
      <div className={`category-row flex flex-1 items-center gap-3 pr-3 ${sub ? "py-2" : "py-3"}`}>
        <span
          className={`category-row-icon grid shrink-0 place-items-center rounded-full text-white ${sub ? "size-7" : "size-9"} ${CATEGORY_COLORS.find((c) => c.value === s.color)?.swatch ?? ""}`}
          aria-hidden
        >
          <SectorIcon name={s.icon} className={sub ? "size-3.5" : "size-4"} />
        </span>
        <Link href={`/directory/categories/${s.slug}`} className="flex min-w-0 flex-1 flex-col">
          <span className={sub ? "text-sm hover:underline" : "font-medium hover:underline"}>{s.name}</span>
          {!sub ? (
            <span className="truncate text-xs text-muted-foreground">
              {s.children_count ? `${s.children_count} sub-categories · ` : ""}
              {s.fields.length ? s.fields.map((f) => f.label).join(", ") : "No extra details"}
            </span>
          ) : null}
        </Link>
        {!s.is_active ? <StatusBadge tone="neutral">Hidden</StatusBadge> : null}
        <span className="hidden text-sm text-muted-foreground tabular-nums sm:inline">{s.places_count ?? 0} places</span>
        {!sub ? <IconAction icon={Plus} label={`Add a Sub-Category to ${s.name}`} href={`/directory/categories/create?parent=${s.slug}`} /> : null}
        <IconAction icon={Pencil} label="Edit" href={`/directory/categories/${s.slug}`} />
        <IconAction
          icon={Trash2}
          label={s.places_count ? "Has Places, Can't Delete" : s.children_count ? "Has Sub-Categories, Can't Delete" : "Delete"}
          danger
          disabled={blocked}
          onClick={() => remove(s)}
        />
      </div>
    );
  };

  return (
    <>
      <PageHeader
        title="Business Categories"
        description="What readers browse and search for: main categories (Food & drink, Services) and sub-categories under them (Bakery, Plumber). Drag to change the order of menus and filters."
        actions={
          <Button asChild>
            <Link href="/directory/categories/create">
              <Plus />
              Add Category
            </Link>
          </Button>
        }
      />
      {query.isPending ? (
        <Skeleton className="h-72 w-full rounded-xl" />
      ) : query.isError ? (
        <p className="panel-card">{query.error.message}</p>
      ) : (
        <SortableList
          items={groups.map((g) => g.main)}
          getId={(s) => s.slug}
          handleLabel={(s) => `Move ${s.name}`}
          onReorder={reorder}
          renderItem={(main) => {
            const children = groups.find((g) => g.main.slug === main.slug)?.children ?? [];
            return (
              <div className="category-group flex min-w-0 flex-1 flex-col">
                {row(main, false)}
                {children.length ? (
                  <div className="category-children mb-3 mr-3 ml-6 border-l pl-2">
                    <SortableList items={children} getId={(s) => s.slug} handleLabel={(s) => `Move ${s.name}`} onReorder={reorder} renderItem={(s) => row(s, true)} />
                  </div>
                ) : null}
              </div>
            );
          }}
        />
      )}
    </>
  );
}
