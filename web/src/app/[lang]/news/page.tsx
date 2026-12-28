import {
  NewsBrowser,
  NewsBrowserSkeleton,
} from "@/components/news/news-browser";
import { NewsHeader } from "@/components/news/news-header";
import { alternatesFor } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import type { SearchParams } from "@/types/routes";
import type { Metadata } from "next";
import { Suspense } from "react";

export async function generateMetadata(): Promise<Metadata> {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  return {
    title: tc(t("Latest news")),
    description: t("The newest stories from around Melaka."),
    alternates: alternatesFor(await getLang(), "/news"),
  };
}

export default async function LatestPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  return (
    <div className="latest-page site-container flex flex-col gap-4 py-6">
      <NewsHeader active="latest" title={tc(t("Latest"))} lead={t("Every story from around Melaka. Narrow it down by section, area or time.")} />
      <Suspense fallback={<NewsBrowserSkeleton />}>
        <NewsBrowser
          basePath="/news"
          searchParams={searchParams}
          empty={t("No stories yet.")}
        />
      </Suspense>
    </div>
  );
}
