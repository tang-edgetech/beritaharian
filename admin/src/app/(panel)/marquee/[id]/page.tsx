"use client";

import { MarqueeForm } from "@/components/marquee/marquee-form";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import type { AdminMarqueeItem } from "@cendol/api-client";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";

export default function EditMarqueeLinePage() {
  const { id } = useParams<{ id: string }>();
  const query = useQuery({ queryKey: ["marquee-item", id], queryFn: () => api.get<{ data: AdminMarqueeItem }>(`admin/marquee/${id}`).then((r) => r.data) });
  const m = query.data;

  return (
    <>
      <PageHeader
        back="/marquee"
        backLabel="Moving Text"
        title={m ? "Edit Moving Text" : <Skeleton className="h-8 w-72" />}
        description={m ? `${m.clicks.toLocaleString()} ${m.clicks === 1 ? "tap" : "taps"} so far.` : null}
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
      ) : m ? (
        <MarqueeForm key={m.id} item={m} />
      ) : null}
    </>
  );
}
