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
import { INTERVAL_LABEL, perkSummary, SALES_VIEW, usePlans } from "@/lib/sales";
import type { AdminPlan, MessageResponse, PlanFeatureField } from "@cendol/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";

export default function PlansPage() {
  const { can } = useAuth();
  const canEdit = can("billing.plans");
  const query = usePlans(SALES_VIEW.some((p) => can(p)));
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  async function reorder(items: AdminPlan[]) {
    queryClient.setQueryData<{ data: AdminPlan[]; features: PlanFeatureField[] }>(["billing-plans"], (old) => (old ? { ...old, data: items } : old));
    try {
      notify.success((await api.put<MessageResponse>("admin/billing/plans/order", { slugs: items.map((p) => p.slug) })).message);
    } catch (error) {
      notify.error(error);
      await queryClient.invalidateQueries({ queryKey: ["billing-plans"] });
    }
  }

  async function remove(plan: AdminPlan) {
    const ok = await confirm({
      title: `Delete the ${plan.name} plan?`,
      description: "Only plans nobody has ordered can be deleted. To stop new orders for a plan that's in use, turn it off instead.",
      confirmLabel: "Delete plan",
      danger: true,
    });
    if (!ok) return;
    try {
      notify.success((await api.delete<MessageResponse>(`admin/billing/plans/${plan.slug}`)).message);
      await queryClient.invalidateQueries({ queryKey: ["billing-plans"] });
    } catch (error) {
      notify.error(error);
    }
  }

  if (!SALES_VIEW.some((p) => can(p))) return <p className="panel-card">You don&apos;t have permission to see plans.</p>;

  return (
    <>
      <PageHeader
        title="Plans"
        description="What place owners can pay for each month or year. Drag to set the order owners see them in."
        actions={
          canEdit ? (
            <Button asChild>
              <Link href="/billing/plans/create">
                <Plus />
                Add plan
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
          items={query.data.data}
          getId={(p) => p.slug}
          handleLabel={(p) => `Move ${p.name}`}
          onReorder={reorder}
          disabled={!canEdit}
          renderItem={(p) => (
            <div id={`plan-${p.slug}`} className={["plan-card flex flex-1 flex-wrap items-center gap-3 py-3 pr-3", p.is_default ? "is-default" : "", p.is_active ? "" : "is-off"].join(" ")}>
              <Link href={`/billing/plans/${p.slug}`} className="plan-card-text flex min-w-0 flex-1 basis-56 flex-col">
                <span className="plan-card-name flex flex-wrap items-center gap-2 font-medium">
                  <span className="hover:underline">{p.name}</span>
                  {p.is_default ? <StatusBadge tone="good">Starting plan</StatusBadge> : null}
                  {!p.is_active ? <StatusBadge tone="neutral">Off: no new orders</StatusBadge> : null}
                </span>
                <span className="plan-card-perks truncate text-xs text-muted-foreground">{perkSummary(p.features, query.data.features)}</span>
              </Link>
              <span className="plan-card-price text-sm font-semibold whitespace-nowrap tabular-nums">
                {p.is_free ? "Free" : `${p.price} ${INTERVAL_LABEL[p.interval].short}`}
              </span>
              <span className="plan-card-live w-20 text-right text-sm text-muted-foreground tabular-nums" title="Listings on this plan now">
                {p.live_count ?? 0} live
              </span>
              <span className="plan-card-actions flex items-center gap-1">
                <IconAction icon={Pencil} label={canEdit ? "Edit" : "Open"} href={`/billing/plans/${p.slug}`} />
                {canEdit ? (
                  <IconAction
                    icon={Trash2}
                    label={p.is_default ? "Starting plan, can't delete" : p.live_count ? "In use, can't delete" : "Delete"}
                    danger
                    disabled={p.is_default || Boolean(p.live_count)}
                    onClick={() => remove(p)}
                  />
                ) : null}
              </span>
            </div>
          )}
        />
      )}
    </>
  );
}
