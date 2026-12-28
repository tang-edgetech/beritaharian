"use client";

import { EventForm } from "@/components/events/event-form";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import type { AdminEvent } from "@cendol/api-client";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";

export default function EditEventPage() {
  const { id } = useParams<{ id: string }>();
  const query = useQuery({ queryKey: ["event", id], queryFn: () => api.get<{ data: AdminEvent }>(`admin/events/${id}`).then((r) => r.data) });
  const e = query.data;

  return (
    <>
      <PageHeader
        back={e?.status === "pending" ? "/events/review" : "/events"}
        backLabel={e?.status === "pending" ? "Events to Check" : "Events"}
        title={e ? e.title : <Skeleton className="h-8 w-72" />}
        description={e ? `${e.views.toLocaleString()} views · ${e.cta_clicks.toLocaleString()} button taps.` : null}
      />
      {query.isPending ? (
        <Skeleton className="h-96 w-full rounded-xl" />
      ) : query.isError ? (
        <div className="panel-card text-center">
          <p className="font-medium">{query.error.message}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => query.refetch()}>
            Try again
          </Button>
        </div>
      ) : e ? (
        <EventForm key={e.id} event={e} />
      ) : null}
    </>
  );
}
