import { pageFrom, StoryList, StoryListSkeleton } from "@/components/news/story-list";
import { localePath } from "@/i18n/config";
import { getLang, getServerT } from "@/i18n/server";
import { one, type SearchParams } from "@/types/routes";
import { Search } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getServerT();
  return { title: t("Search"), robots: { index: false } };
}

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getServerT();
  return (
    <div className="search-page site-container flex max-w-3xl flex-col gap-8 py-8">
      <h1 className="page-heading">{t("Search")}</h1>
      <Suspense fallback={<SearchForm value="" />}>
        <SearchBox searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<StoryListSkeleton />}>
        <SearchResults searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function SearchForm({ value }: { value: string }) {
  const lang = await getLang();
  const t = await getServerT();
  return (
    <form action={localePath(lang, "/search")} role="search" className="search-form flex gap-2">
      <label htmlFor="search-page-input" className="sr-only">
        {t("Search the news")}
      </label>
      <span className="relative flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-santan-500" aria-hidden />
        <input
          id="search-page-input"
          name="q"
          type="search"
          defaultValue={value}
          autoFocus={!value}
          placeholder={t("e.g. banjir, Jonker Street, pasar malam")}
          className="h-12 w-full rounded-full border border-santan-300 bg-white pr-4 pl-12 outline-none focus:border-pandan-500 focus:ring-2 focus:ring-pandan-200 dark:border-santan-700 dark:bg-santan-900"
        />
      </span>
      <button type="submit" className="h-12 rounded-full bg-gula-900 px-6 font-bold text-coconut hover:bg-gula-800 dark:bg-marigold-400 dark:text-gula-900">
        {t("Search")}
      </button>
    </form>
  );
}

async function SearchBox({ searchParams }: { searchParams: SearchParams }) {
  return <SearchForm value={one((await searchParams).q)} />;
}

async function SearchResults({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const q = one(params.q).slice(0, 100);
  const t = await getServerT();
  if (!q) return <p className="text-santan-500">{t("Type a word or place above to find stories.")}</p>;
  // the search words go in bold where the sentence's {query} is, so each language keeps its own word order
  const [before, after] = t("Stories matching {query}").split("{query}");
  return (
    <section className="flex flex-col gap-3" aria-label={t("Results for {query}", { query: q })}>
      <p className="text-sm text-santan-500">
        {before}
        <strong className="text-gula-900 dark:text-coconut">“{q}”</strong>
        {after}
      </p>
      <StoryList query={{ q, page: pageFrom(params.page) }} basePath="/search" keep={{ q }} layout="rows" empty={t("Nothing found. Try a shorter word, or the name of a place.")} />
    </section>
  );
}
