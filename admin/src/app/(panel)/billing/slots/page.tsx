"use client";

import { useConfirm } from "@/components/confirm-dialog";
import { IconAction } from "@/components/icon-action";
import { PageHeader } from "@/components/page-header";
import { SortableList } from "@/components/sortable-list";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { notify } from "@/lib/notify";
import { PROMOTIONS_VIEW, SALES_VIEW, SLOT_KINDS, SLOT_SCOPES, useSlots } from "@/lib/sales";
import type { AdminAdSlot, MessageResponse } from "@cendol/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { Megaphone, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";

export default function SlotsPage() {
  const { can } = useAuth();
  const canEdit = can("billing.plans");
  const query = useSlots(SALES_VIEW.some((p) => can(p)));
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  async function reorder(items: AdminAdSlot[]) {
    queryClient.setQueryData(["billing-slots"], items);
    try {
      notify.success((await api.put<MessageResponse>("admin/billing/slots/order", { slugs: items.map((s) => s.slug) })).message);
    } catch (error) {
      notify.error(error);
      await queryClient.invalidateQueries({ queryKey: ["billing-slots"] });
    }
  }

  async function remove(slot: AdminAdSlot) {
    const ok = await confirm({
      title: `Delete “${slot.name}”?`,
      description: "Only slots that have never been booked can be deleted. To stop new bookings, turn the slot off instead.",
      confirmLabel: "Delete Slot",
      danger: true,
    });
    if (!ok) return;
    try {
      notify.success((await api.delete<MessageResponse>(`admin/billing/slots/${slot.slug}`)).message);
      await queryClient.invalidateQueries({ queryKey: ["billing-slots"] });
    } catch (error) {
      notify.error(error);
    }
  }

  if (!SALES_VIEW.some((p) => can(p))) return <p className="panel-card">You don&apos;t have permission to see promotion slots.</p>;

  return (
    <>
      <PageHeader
        title="Promotion Slots"
        description="Places on the site where owners can book a sponsored card or a shout-out by the day. Drag to set the order owners see them in."
        actions={
          canEdit ? (
            <Button asChild>
              <Link href="/billing/slots/create">
                <Plus />
                Add Slot
              </Link>
            </Button>
          ) : null
        }
      />
      {query.isPending ? (
        <Skeleton className="h-72 w-full rounded-xl" />
      ) : query.isError ? (
        <p className="panel-card">{query.error.message}</p>
      ) : (
        <SortableList
          items={query.data}
          getId={(s) => s.slug}
          handleLabel={(s) => `Move ${s.name}`}
          onReorder={reorder}
          disabled={!canEdit}
          renderItem={(s) => (
            <div id={`slot-${s.slug}`} className={["slot-card flex flex-1 flex-wrap items-center gap-3 py-3 pr-3", s.is_active ? "" : "is-off"].join(" ")}>
              <Link href={`/billing/slots/${s.slug}`} className="slot-card-text flex min-w-0 flex-1 basis-56 flex-col">
                <span className="slot-card-name flex flex-wrap items-center gap-2 font-medium">
                  <span className="hover:underline">{s.name}</span>
                  {!s.is_active ? <StatusBadge tone="neutral">Off: No New Bookings</StatusBadge> : null}
                </span>
                <span className="slot-card-meta truncate text-xs text-muted-foreground">
                  {SLOT_KINDS.find((k) => k.value === s.kind)?.label} · {SLOT_SCOPES.find((k) => k.value === s.scope)?.label} · up to {s.capacity} a day · {s.min_days}–{s.max_days} days
                </span>
              </Link>
              <span className="slot-card-price text-sm font-semibold whitespace-nowrap tabular-nums">{s.price_per_day} / day</span>
              <span className="slot-card-live w-24 text-right text-sm text-muted-foreground tabular-nums" title="Bookings showing today">
                {s.live_count ?? 0} showing
              </span>
              <span className="slot-card-actions flex items-center gap-1">
                {PROMOTIONS_VIEW.some((p) => can(p)) ? <IconAction icon={Megaphone} label="See Bookings" href={`/billing/promotions/all?slot=${s.slug}`} /> : null}
                <IconAction icon={Pencil} label={canEdit ? "Edit" : "Open"} href={`/billing/slots/${s.slug}`} />
                {canEdit ? <IconAction icon={Trash2} label={s.live_count ? "Showing Now, Can't Delete" : "Delete"} danger disabled={Boolean(s.live_count)} onClick={() => remove(s)} /> : null}
              </span>
            </div>
          )}
        />
      )}
    </>
  );
}
