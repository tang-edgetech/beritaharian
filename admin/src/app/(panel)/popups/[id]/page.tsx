"use client";

import { PageHeader } from "@/components/page-header";
import { PopupForm } from "@/components/popups/popup-form";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { tapRate } from "@/lib/popups";
import type { AdminPopup } from "@cendol/api-client";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";

export default function EditPopupPage() {
  const { id } = useParams<{ id: string }>();
  const query = useQuery({ queryKey: ["popup", id], queryFn: () => api.get<{ data: AdminPopup }>(`admin/popups/${id}`).then((r) => r.data) });
  const p = query.data;

  return (
    <>
      <PageHeader
        back="/popups"
        backLabel="Landing Popups"
        title={p ? p.name : <Skeleton className="h-8 w-72" />}
        description={p ? `${p.views.toLocaleString()} views · ${p.clicks.toLocaleString()} taps (${tapRate(p)}) · closed ${p.closes.toLocaleString()} times.` : null}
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
      ) : p ? (
        <PopupForm key={p.id} popup={p} />
      ) : null}
    </>
  );
}
