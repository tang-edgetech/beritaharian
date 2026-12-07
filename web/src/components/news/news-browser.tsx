import { getAreas, getCategories, type ArticleListQuery } from "@/lib/news";
import { newsFiltersFromSearch } from "@/lib/news-filters";
import type { SearchParams } from "@/types/routes";
import { Suspense } from "react";
import { NewsFilterBar } from "./news-filter-bar";
import { StoryList, StoryListSkeleton } from "./story-list";

interface NewsBrowserProps {
  basePath: string;
  searchParams: SearchParams;
  /** What the page is about (the reader can't change it), e.g. { category: "food" }. */
  fixed?: Pick<ArticleListQuery, "category" | "area" | "tag">;
  empty: string;
  hideSearch?: boolean;
  searchPlaceholder?: string;
}

/** Filter bar + stories, for every page that lists stories. */
export async function NewsBrowser({
  basePath,
  searchParams,
  fixed = {},
  empty,
  hideSearch,
  searchPlaceholder,
}: NewsBrowserProps) {
  const search = await searchParams;
  const filters = newsFiltersFromSearch(search);
  const [areas, categories] = await Promise.all([
    getAreas(),
    fixed.category ? Promise.resolve([]) : getCategories(),
  ]);
  // the list remounts per filter set, so its skeleton shows while a new set loads
  const key = JSON.stringify(filters);
  return (
    <div className="news-browser flex flex-col gap-6">
      <NewsFilterBar
        basePath={basePath}
        filters={filters}
        areas={areas}
        categories={fixed.category ? undefined : categories}
        hideArea={Boolean(fixed.area)}
        hideSearch={hideSearch}
        searchPlaceholder={searchPlaceholder}
      />
      <Suspense key={key} fallback={<StoryListSkeleton />}>
        <StoryList
          fixed={fixed}
          filters={filters}
          basePath={basePath}
          empty={empty}
        />
      </Suspense>
    </div>
  );
}

export function NewsBrowserSkeleton() {
  return (
    <div className="news-browser flex flex-col gap-6" aria-busy>
      <div className="h-16 animate-pulse rounded-card bg-santan-100 dark:bg-santan-900" />
      <StoryListSkeleton />
    </div>
  );
}
