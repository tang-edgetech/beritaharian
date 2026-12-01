"use client";

import { SlotForm } from "@/components/billing/slot-form";
import { useConfirm } from "@/components/confirm-dialog";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { notify } from "@/lib/notify";
import { PROMOTIONS_VIEW, SLOT_KINDS, SLOT_SCOPES } from "@/lib/sales";
import type { AdminAdSlot, MessageResponse } from "@cendol/api-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Megaphone, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

export default function EditSlotPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { can } = useAuth();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["billing-slot", slug],
    queryFn: () => api.get<{ data: AdminAdSlot }>(`admin/billing/slots/${slug}`).then((r) => r.data),
  });
  const slot = query.data;

  async function remove() {
    if (!slot) return;
    const ok = await confirm({
      title: `Delete “${slot.name}”?`,
      description: "Only slots that have never been booked can be deleted. To stop new bookings, turn off “Owners can book this slot” instead.",
      confirmLabel: "Delete slot",
      danger: true,
    });
    if (!ok) return;
    try {
      notify.success((await api.delete<MessageResponse>(`admin/billing/slots/${slot.slug}`)).message);
      await queryClient.invalidateQueries({ queryKey: ["billing-slots"] });
      router.replace("/billing/slots");
    } catch (error) {
      notify.error(error);
    }
  }

  return (
    <>
      <PageHeader
        back="/billing/slots"
        backLabel="Promotion slots"
        title={slot ? slot.name : <Skeleton className="h-8 w-48" />}
        description={
          slot ? (
            <span className="flex flex-wrap items-center gap-2">
              <span>{slot.price_per_day} a day</span>
              <span aria-hidden>·</span>
              <span>{slot.live_count ?? 0} showing today</span>
              {!slot.is_active ? <StatusBadge tone="neutral">Off: no new bookings</StatusBadge> : null}
            </span>
          ) : null
        }
        actions={
          slot ? (
            <>
              {PROMOTIONS_VIEW.some((p) => can(p)) ? (
                <Button asChild variant="outline">
                  <Link href={`/billing/promotions/all?slot=${slot.slug}`}>
                    <Megaphone />
                    See bookings
                  </Link>
                </Button>
              ) : null}
              {can("billing.plans") ? (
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
        <section className="slot-readonly panel-card flex max-w-3xl flex-col gap-2 text-sm">
          <p>
            {SLOT_KINDS.find((k) => k.value === query.data.kind)?.label} · {SLOT_SCOPES.find((k) => k.value === query.data.scope)?.label}
          </p>
          <p>
            Up to {query.data.capacity} a day · bookings of {query.data.min_days}–{query.data.max_days} days
          </p>
          {query.data.description ? <p className="text-muted-foreground">{query.data.description}</p> : null}
        </section>
      ) : (
        <SlotForm key={query.dataUpdatedAt} slot={query.data} onSaved={() => void query.refetch()} />
      )}
    </>
  );
}
