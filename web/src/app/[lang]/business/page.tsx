import { NewsBrowser, NewsBrowserSkeleton } from "@/components/news/news-browser";
import { BusinessHub } from "@/components/places/business-hub";
import { alternatesFor } from "@/i18n/config";
import { getLang, getServerT } from "@/i18n/server";
import type { SearchParams } from "@/types/routes";
import type { Metadata } from "next";
import { Suspense } from "react";

export async function generateMetadata(): Promise<Metadata> {
  const [t, lang] = await Promise.all([getServerT(), getLang()]);
  return {
    title: t("Business in Melaka"),
    description: t("Find shops and services around Melaka, from plumbers and CCTV to car accessories and food, with business news."),
    alternates: alternatesFor(lang, "/business"),
  };
}

/** The Business section: a finder for everyday shops and services first, then business news with filters. */
export default async function BusinessPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getServerT();
  return (
    <div className="business-page site-container flex flex-col gap-6 py-6">
      <header className="flex flex-col gap-1">
        <h1 className="page-heading">{t("Business in Melaka")}</h1>
        <p className="page-lead">{t("Shops, services and the local economy.")}</p>
      </header>
      <Suspense fallback={<NewsBrowserSkeleton />}>
        <BusinessHub
          stories={<NewsBrowser basePath="/business" fixed={{ category: "business" }} searchParams={searchParams} empty={t("No business stories yet.")} />}
        />
      </Suspense>
    </div>
  );
}
