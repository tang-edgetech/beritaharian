"use client";

import { PlanForm } from "@/components/billing/plan-form";
import { useConfirm } from "@/components/confirm-dialog";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { notify } from "@/lib/notify";
import { INTERVAL_LABEL, perkSummary } from "@/lib/sales";
import type { AdminPlan, MessageResponse, PlanFeatureField } from "@cendol/api-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Repeat, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

export default function EditPlanPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { can } = useAuth();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["billing-plan", slug],
    queryFn: () => api.get<{ data: AdminPlan; features: PlanFeatureField[] }>(`admin/billing/plans/${slug}`),
  });
  const plan = query.data?.data;

  async function remove() {
    if (!plan) return;
    const ok = await confirm({
      title: `Delete the ${plan.name} plan?`,
      description: "Only plans nobody has ever ordered can be deleted. To stop new orders for a plan that's in use, turn off “Owners can order this plan” instead.",
      confirmLabel: "Delete plan",
      danger: true,
    });
    if (!ok) return;
    try {
      notify.success((await api.delete<MessageResponse>(`admin/billing/plans/${plan.slug}`)).message);
      await queryClient.invalidateQueries({ queryKey: ["billing-plans"] });
      router.replace("/billing/plans");
    } catch (error) {
      notify.error(error);
    }
  }

  return (
    <>
      <PageHeader
        back="/billing/plans"
        backLabel="Plans"
        title={plan ? plan.name : <Skeleton className="h-8 w-48" />}
        description={
          plan ? (
            <span className="flex flex-wrap items-center gap-2">
              <span>{plan.is_free ? "Free" : `${plan.price} ${INTERVAL_LABEL[plan.interval].short}`}</span>
              <span aria-hidden>·</span>
              <span>{plan.live_count ?? 0} listing(s) on it now</span>
              {plan.is_default ? <StatusBadge tone="good">Starting plan</StatusBadge> : null}
              {!plan.is_active ? <StatusBadge tone="neutral">Off: no new orders</StatusBadge> : null}
            </span>
          ) : null
        }
        actions={
          plan ? (
            <>
              <Button asChild variant="outline">
                <Link href={`/billing/subscriptions/all?plan=${plan.slug}`}>
                  <Repeat />
                  See orders
                </Link>
              </Button>
              {can("billing.plans") && !plan.is_default ? (
                <Button variant="outline" className="text-destructive" onClick={remove}>
                  <Trash2 />
                  Delete
                </Button>
              ) : null}
            </>
          ) : null
        }
      />
      {query.isPending ? (
        <Skeleton className="h-96 w-full max-w-3xl rounded-xl" />
      ) : query.isError ? (
        <p className="panel-card">{query.error.message}</p>
      ) : !can("billing.plans") ? (
        <section className="plan-readonly panel-card flex max-w-3xl flex-col gap-2 text-sm">
          <h2 className="panel-card-title">What the plan includes</h2>
          <p>{perkSummary(query.data.data.features, query.data.features)}</p>
          {query.data.data.description ? <p className="text-muted-foreground">{query.data.data.description}</p> : null}
        </section>
      ) : (
        <PlanForm key={query.dataUpdatedAt} plan={query.data.data} fields={query.data.features} onSaved={() => void query.refetch()} />
      )}
    </>
  );
}
