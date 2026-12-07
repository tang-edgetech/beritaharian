import { toneFor } from "@/components/news/category-tone";
import {
  NewsBrowser,
  NewsBrowserSkeleton,
} from "@/components/news/news-browser";
import { alternatesFor, localePath } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import { getCategories, getSectionBanners } from "@/lib/news";
import { PinnedPromotions } from "@/components/home/banner-tiers";
import { SectionTopBoard } from "@/components/news/section-top-board";
import { SectionPlaces } from "@/components/news/section-places";
import type { RouteParams, SearchParams } from "@/types/routes";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";

type Props = { params: RouteParams<"category">; searchParams: SearchParams };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  const found = (await getCategories()).find((c) => c.slug === category);
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  return found
    ? {
        title: tc(t("{section} news", { section: found.name })),
        description:
          found.description ??
          t("{section} stories from Melaka.", { section: found.name }),
        alternates: alternatesFor(await getLang(), `/news/${category}`),
      }
    : { title: tc(t("Section not found")) };
}

export default function CategoryPage({ params, searchParams }: Props) {
  return (
    <div className="category-page site-container flex flex-col gap-6 py-6">
      <Suspense fallback={<div className="h-20" />}>
        <CategoryHeader params={params} />
      </Suspense>
      <Suspense fallback={null}>
        <CategoryPinned params={params} />
      </Suspense>
      <Suspense fallback={null}>
        <CategoryBoard params={params} />
      </Suspense>
      <Suspense fallback={null}>
        <CategoryPlaces params={params} />
      </Suspense>
      <Suspense fallback={<NewsBrowserSkeleton />}>
        <CategoryStories params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function CategoryHeader({ params }: { params: Props["params"] }) {
  const { category } = await params;
  // Business has its own home: the finder for shops and services, with its news
  if (category === "business") permanentRedirect(localePath(await getLang(), "/business"));
  const found = (await getCategories()).find((c) => c.slug === category);
  if (!found) notFound();
  const tone = toneFor(found.color);
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  return (
    <header className="flex flex-col gap-2">
      <span
        className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-1 text-xs font-bold tracking-wide uppercase ${tone.chip}`}
      >
        <span className={`size-2 rounded-full ${tone.dot}`} aria-hidden />
        {t("Section")}
      </span>
      <h1 className="page-heading">{tc(found.name)}</h1>
      {found.description ? (
        <p className="page-lead">{found.description}</p>
      ) : null}
    </header>
  );
}

async function CategoryStories({ params, searchParams }: Props) {
  const { category } = await params;
  const t = await getServerT();
  return (
    <NewsBrowser
      basePath={`/news/${category}`}
      fixed={{ category }}
      searchParams={searchParams}
      empty={t("No stories in this section yet.")}
    />
  );
}

async function CategoryPlaces({ params }: { params: Props["params"] }) {
  const { category } = await params;
  return <SectionPlaces category={category} />;
}

/** Promotions pinned to this section for their dates (e.g. an event on the Events page). */
async function CategoryPinned({ params }: { params: Props["params"] }) {
  const { category } = await params;
  return <PinnedPromotions banners={await getSectionBanners(category)} />;
}

/** The lead story, the latest and live alerts at the top of sections that have a board (Traffic & Roads). */
async function CategoryBoard({ params }: { params: Props["params"] }) {
  const { category } = await params;
  return <SectionTopBoard section={category} />;
}
