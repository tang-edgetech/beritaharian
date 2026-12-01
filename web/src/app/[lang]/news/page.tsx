import { pageFrom, StoryList, StoryListSkeleton } from "@/components/news/story-list";
import { alternatesFor } from "@/i18n/config";
import { getLang, getServerT } from "@/i18n/server";
import type { SearchParams } from "@/types/routes";
import type { Metadata } from "next";
import { Suspense } from "react";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getServerT();
  return { title: t("Latest news"), description: t("The newest stories from around Melaka."), alternates: alternatesFor(await getLang(), "/news") };
}

export default async function LatestPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getServerT();
  return (
    <div className="latest-page site-container flex flex-col gap-8 py-8">
      <header className="flex flex-col gap-2">
        <h1 className="page-heading">{t("Latest")}</h1>
        <p className="page-lead">{t("Every story, newest first.")}</p>
      </header>
      <Suspense fallback={<StoryListSkeleton />}>
        <LatestList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function LatestList({ searchParams }: { searchParams: SearchParams }) {
  const page = pageFrom((await searchParams).page);
  const t = await getServerT();
  return <StoryList query={{ page }} basePath="/news" empty={t("No stories yet.")} />;
}
