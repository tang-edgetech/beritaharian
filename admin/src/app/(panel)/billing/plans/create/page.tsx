"use client";

import { PlanForm } from "@/components/billing/plan-form";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth";
import { usePlans } from "@/lib/sales";
import { useRouter } from "next/navigation";

export default function CreatePlanPage() {
  const router = useRouter();
  const { can } = useAuth();
  const plans = usePlans(can("billing.plans"));

  return (
    <>
      <PageHeader back="/billing/plans" backLabel="Plans" title="Add a plan" />
      {!can("billing.plans") ? (
        <p className="panel-card">You don&apos;t have permission to add plans.</p>
      ) : plans.isPending ? (
        <Skeleton className="h-96 w-full max-w-3xl rounded-xl" />
      ) : plans.isError ? (
        <p className="panel-card">{plans.error.message}</p>
      ) : (
        <PlanForm fields={plans.data.features} onSaved={(saved) => router.replace(`/billing/plans/${saved.slug}`)} />
      )}
    </>
  );
}
