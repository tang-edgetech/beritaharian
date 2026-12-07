import {
  NewsBrowser,
  NewsBrowserSkeleton,
} from "@/components/news/news-browser";
import { alternatesFor } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import { getTag } from "@/lib/news";
import type { RouteParams, SearchParams } from "@/types/routes";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

type Props = { params: RouteParams<"tag">; searchParams: SearchParams };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tag = await getTag((await params).tag);
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  return tag
    ? {
        title: `#${tag.name}`,
        alternates: alternatesFor(await getLang(), `/topics/${tag.slug}`),
      }
    : { title: tc(t("Topic not found")) };
}

export default function TopicPage({ params, searchParams }: Props) {
  return (
    <div className="topic-page site-container flex flex-col gap-4 py-6">
      <Suspense fallback={<div className="h-16" />}>
        <TopicHeader params={params} />
      </Suspense>
      <Suspense fallback={<NewsBrowserSkeleton />}>
        <TopicStories params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function TopicHeader({ params }: { params: Props["params"] }) {
  const tag = await getTag((await params).tag);
  if (!tag) notFound();
  const t = await getServerT();
  return (
    <header className="flex flex-col gap-1">
      <span className="text-sm font-bold tracking-wide text-santan-500 uppercase">
        {t("Topic")}
      </span>
      <h1 className="page-heading">#{tag.name}</h1>
    </header>
  );
}

async function TopicStories({ params, searchParams }: Props) {
  const { tag } = await params;
  const t = await getServerT();
  return (
    <NewsBrowser
      basePath={`/topics/${tag}`}
      fixed={{ tag }}
      searchParams={searchParams}
      empty={t("No stories on this topic yet.")}
    />
  );
}
