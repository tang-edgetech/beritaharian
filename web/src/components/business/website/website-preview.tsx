"use client";

import { FormMessage } from "@/components/account/auth-ui";
import { SiteView } from "@/components/business-site/site-view";
import { useT, useTitleCase } from "@/i18n/client";
import type { PublicSite, SitePageKey } from "@cendol/api-client";
import { Eye } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { PanelSkeleton, useOwnerData } from "../sales-bits";

/**
 * Website › Preview: the saved draft drawn exactly as readers will see it, before it goes for review.
 * Page links stay inside the preview (?page=menu); visits here are not counted.
 */
export function WebsitePreview({ placeId }: { placeId: string }) {
  const t = useT();
  const tc = useTitleCase();
  const search = useSearchParams();
  const { data, error, loading } = useOwnerData<PublicSite>(`me/businesses/${placeId}/site/preview`);

  if (loading) return <PanelSkeleton />;
  if (error || !data) return <FormMessage>{error ?? t("Something went wrong. Please try again.")}</FormMessage>;
  if (!data.pages.length) return <FormMessage>{t("Switch on at least one section in Content to see a preview.")}</FormMessage>;

  const wanted = search.get("page") as SitePageKey | null;
  const page = data.pages.find((p) => p.key === wanted) ?? data.pages[0];
  const base = `/my-business/${placeId}/website/preview`;

  return (
    <div className="website-preview flex flex-col gap-3">
      <p className="flex items-center gap-2 rounded-xl bg-marigold-50 px-4 py-3 text-sm dark:bg-gula-900">
        <Eye className="size-4 shrink-0" aria-hidden />
        {t("This is your saved draft. Readers see it only after our team approves it.")}
      </p>
      <div className="website-preview-frame overflow-hidden rounded-card border border-santan-200 dark:border-santan-800">
        <SiteView site={data} page={page} t={t} tc={tc} preview pageHref={(key) => (key === data.pages[0].key ? base : `${base}?page=${key}`)} />
      </div>
    </div>
  );
}
