import { getServerT, getServerTitleCase } from "@/i18n/server";
import { plural } from "@/i18n/translate";
import { getArticles, type ArticleListQuery } from "@/lib/news";
import {
  hasNewsFilters,
  newsAddress,
  type NewsFilters,
} from "@/lib/news-filters";
import Link from "@/components/site/link";
import { Pager } from "@/components/site/pager";
import { StoryCard, StoryRow } from "./article-cards";

interface StoryListProps {
  /** What this page is about and can't be changed by the reader, e.g. { category: "food" }. */
  fixed?: Pick<ArticleListQuery, "category" | "area" | "tag">;
  /** What the reader chose in the filter bar (also in the address). */
  filters: NewsFilters;
  /** Address of this list, e.g. /news/food. */
  basePath: string;
  empty: string;
}

/** A page of stories as cards or a list, with how many matched and numbered pages. Everything lives in the address. */
export async function StoryList({
  fixed = {},
  filters,
  basePath,
  empty,
}: StoryListProps) {
  const result = await getArticles({
    ...fixed,
    category: fixed.category ?? filters.category,
    area: fixed.area ?? filters.area,
    q: filters.q,
    when: filters.when,
    label: filters.label,
    sort: filters.sort,
    page: filters.page,
  });
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);

  if (!result) {
    return (
      <p className="story-list-error rounded-card bg-marigold-50 p-5 text-sm dark:bg-gula-900">
        {t("We couldn't load these stories. Please refresh in a minute.")}
      </p>
    );
  }

  const narrowed = hasNewsFilters(filters);
  const total = result.meta.total ?? result.data.length;
  if (!result.data.length) {
    return (
      <div className="story-list-empty flex flex-col items-start gap-3 rounded-card bg-santan-100 p-6 text-santan-600 dark:bg-santan-900 dark:text-santan-300">
        <p>{narrowed ? t("No stories match these filters.") : empty}</p>
        {narrowed ? (
          <Link
            href={newsAddress(basePath, {
              sort: filters.sort,
              view: filters.view,
            })}
            className="font-bold text-pandan-700 hover:underline dark:text-pandan-300"
          >
            {tc(t("Clear filters"))}
          </Link>
        ) : null}
      </div>
    );
  }

  const page = result.meta.current_page;
  const last = result.meta.last_page;
  const link = (n: number) => newsAddress(basePath, { ...filters, page: n });

  return (
    <div className="story-list flex flex-col gap-6">
      <p className="story-list-count text-sm font-semibold text-santan-500 tabular-nums">
        {plural(t, total, "{count} story", "{count} stories")}
      </p>
      {filters.view === "list" ? (
        <div className="story-list-rows flex flex-col">
          {result.data.map((article) => (
            <StoryRow key={article.slug} article={article} />
          ))}
        </div>
      ) : (
        <div className="story-list-grid grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {result.data.map((article) => (
            <StoryCard
              key={article.slug}
              article={article}
              sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            />
          ))}
        </div>
      )}
      <Pager page={page} last={last} link={link} label={t("More stories")} />
    </div>
  );
}

export function StoryListSkeleton() {
  return (
    <div
      className="story-list-skeleton grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      aria-hidden
    >
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="flex flex-col gap-3">
          <div className="aspect-[4/3] animate-pulse rounded-card bg-santan-200 dark:bg-santan-800" />
          <div className="h-4 w-1/3 animate-pulse rounded bg-santan-200 dark:bg-santan-800" />
          <div className="h-5 w-5/6 animate-pulse rounded bg-santan-200 dark:bg-santan-800" />
        </div>
      ))}
    </div>
  );
}
