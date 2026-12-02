"use client";

import { SectorForm } from "@/components/directory/sector-form";
import { PageHeader } from "@/components/page-header";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";

/** /directory/categories/create?parent=services starts a sub-category under Services. */
function CreateCategory() {
  const router = useRouter();
  const parent = useSearchParams().get("parent");

  return (
    <>
      <PageHeader back="/directory/categories" backLabel="Categories" title={parent ? "Add a sub-category" : "Add a category"} />
      <SectorForm defaultParent={parent} onSaved={(saved) => router.replace(`/directory/categories/${saved.slug}`)} />
    </>
  );
}

export default function CreateCategoryPage() {
  return (
    <Suspense>
      <CreateCategory />
    </Suspense>
  );
}
