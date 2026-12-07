"use client";

import { BannerForm } from "@/components/banners/banner-form";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import type { AdminBanner } from "@cendol/api-client";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";

export default function EditBannerPage() {
  const { id } = useParams<{ id: string }>();
  const query = useQuery({ queryKey: ["banner", id], queryFn: () => api.get<{ data: AdminBanner }>(`admin/banners/${id}`).then((r) => r.data) });
  const b = query.data;

  return (
    <>
      <PageHeader
        back="/banners"
        backLabel="Banner slider"
        title={b ? b.title : <Skeleton className="h-8 w-72" />}
        description={b ? `${b.clicks.toLocaleString()} ${b.clicks === 1 ? "tap" : "taps"} so far.` : null}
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
      ) : b ? (
        <BannerForm key={b.id} banner={b} />
      ) : null}
    </>
  );
}
