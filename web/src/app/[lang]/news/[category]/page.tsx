import { toneFor } from "@/components/news/category-tone";
import {
  pageFrom,
  StoryList,
  StoryListSkeleton,
} from "@/components/news/story-list";
import { alternatesFor } from "@/i18n/config";
import { getLang, getServerT } from "@/i18n/server";
import { getCategories } from "@/lib/news";
import { SectionPlaces } from "@/components/news/section-places";
import type { RouteParams, SearchParams } from "@/types/routes";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

type Props = { params: RouteParams<"category">; searchParams: SearchParams };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  const found = (await getCategories()).find((c) => c.slug === category);
  const t = await getServerT();
  return found
    ? {
        title: t("{section} news", { section: found.name }),
        description:
          found.description ??
          t("{section} stories from Melaka.", { section: found.name }),
        alternates: alternatesFor(await getLang(), `/news/${category}`),
      }
    : { title: t("Section not found") };
}

export default function CategoryPage({ params, searchParams }: Props) {
  return (
    <div className="category-page site-container flex flex-col gap-8 py-8">
      <Suspense fallback={<div className="h-20" />}>
        <CategoryHeader params={params} />
      </Suspense>
      <Suspense fallback={<StoryListSkeleton />}>
        <CategoryStories params={params} searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={null}>
        <CategoryPlaces params={params} />
      </Suspense>
    </div>
  );
}

async function CategoryHeader({ params }: { params: Props["params"] }) {
  const { category } = await params;
  const found = (await getCategories()).find((c) => c.slug === category);
  if (!found) notFound();
  const tone = toneFor(found.color);
  const t = await getServerT();
  return (
    <header className="flex flex-col gap-2">
      <span
        className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-1 text-xs font-bold tracking-wide uppercase ${tone.chip}`}
      >
        <span className={`size-2 rounded-full ${tone.dot}`} aria-hidden />
        {t("Section")}
      </span>
      <h1 className="page-heading">{found.name}</h1>
      {found.description ? (
        <p className="page-lead">{found.description}</p>
      ) : null}
    </header>
  );
}

async function CategoryStories({ params, searchParams }: Props) {
  const { category } = await params;
  const page = pageFrom((await searchParams).page);
  const t = await getServerT();
  return (
    <StoryList
      query={{ category, page }}
      basePath={`/news/${category}`}
      empty={t("No stories in this section yet.")}
    />
  );
}

async function CategoryPlaces({ params }: { params: Props["params"] }) {
  const { category } = await params;
  return <SectionPlaces category={category} />;
}
