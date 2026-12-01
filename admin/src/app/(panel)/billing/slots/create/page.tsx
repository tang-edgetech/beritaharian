"use client";

import { SlotForm } from "@/components/billing/slot-form";
import { PageHeader } from "@/components/page-header";
import { useAuth } from "@/lib/auth";
import { useRouter } from "next/navigation";

export default function CreateSlotPage() {
  const router = useRouter();
  const { can } = useAuth();

  return (
    <>
      <PageHeader back="/billing/slots" backLabel="Promotion slots" title="Add a promotion slot" />
      {can("billing.plans") ? (
        <SlotForm onSaved={(saved) => router.replace(`/billing/slots/${saved.slug}`)} />
      ) : (
        <p className="panel-card">You don&apos;t have permission to add promotion slots.</p>
      )}
    </>
  );
}
