"use client";

import { SectorForm } from "@/components/directory/sector-form";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import type { AdminSector } from "@cendol/api-client";
import { useQuery } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";

export default function EditCategoryPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const query = useQuery({
    queryKey: ["directory-sector", slug],
    queryFn: () => api.get<{ data: AdminSector }>(`admin/directory/sectors/${slug}`).then((r) => r.data),
  });

  return (
    <>
      <PageHeader
        back="/directory/categories"
        backLabel="Business Categories"
        title={query.data ? query.data.name : <Skeleton className="h-8 w-48" />}
        description={query.data ? `${query.data.places_count ?? 0} places in this category` : null}
      />
      {query.isPending ? (
        <Skeleton className="h-96 w-full rounded-xl" />
      ) : query.isError ? (
        <p className="panel-card">{query.error.message}</p>
      ) : (
        <SectorForm key={query.dataUpdatedAt} sector={query.data} onSaved={(saved) => router.replace(`/directory/categories/${saved.slug}`)} />
      )}
    </>
  );
}
