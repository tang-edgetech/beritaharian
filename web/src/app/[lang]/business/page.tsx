import { NewsBrowser, NewsBrowserSkeleton } from "@/components/news/news-browser";
import { BusinessHub } from "@/components/places/business-hub";
import { FlashMessage } from "@/components/site/flash-message";
import { alternatesFor } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import type { SearchParams } from "@/types/routes";
import type { Metadata } from "next";
import { Suspense } from "react";

export async function generateMetadata(): Promise<Metadata> {
  const [t, tc, lang] = await Promise.all([getServerT(), getServerTitleCase(), getLang()]);
  return {
    title: tc(t("Business in Melaka")),
    description: t("Find shops and services around Melaka, from plumbers and CCTV to car accessories and food, with business news."),
    alternates: alternatesFor(lang, "/business"),
  };
}

/** The Business section: a finder for everyday shops and services first, then business news with filters. */
export default async function BusinessPage({ searchParams }: { searchParams: SearchParams }) {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  return (
    <div className="business-page site-container flex flex-col gap-6 py-6">
      <FlashMessage />
      <header className="flex flex-col gap-1">
        <h1 className="headline text-4xl text-gula-900 sm:text-5xl dark:text-coconut">{tc(t("Business in Melaka"))}</h1>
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
