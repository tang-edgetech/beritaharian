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
import { StoryRow } from "./article-cards";
import { StoryFolders } from "./story-folders";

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
    <div className="story-list flex flex-col gap-4">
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
        <StoryFolders
          articles={result.data}
          withLead={page === 1 && !narrowed && (filters.sort ?? "newest") === "newest"}
          mixColours={Boolean(fixed.category ?? filters.category)}
        />
      )}
      <Pager page={page} last={last} link={link} label={t("More stories")} />
    </div>
  );
}

export function StoryListSkeleton() {
  return (
    <div
      className="story-list-skeleton grid gap-x-4 gap-y-7 pt-5 sm:grid-cols-2 lg:grid-cols-3"
      aria-hidden
    >
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className={`h-44 animate-pulse rounded-card rounded-tl-none bg-santan-200 dark:bg-santan-800 ${i === 0 ? "sm:col-span-2" : ""}`} />
      ))}
    </div>
  );
}
