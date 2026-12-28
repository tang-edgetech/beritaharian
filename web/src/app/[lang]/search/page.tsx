import {
  NewsBrowser,
  NewsBrowserSkeleton,
} from "@/components/news/news-browser";
import { PlaceCardItem } from "@/components/places/place-bits";
import Link from "@/components/site/link";
import { pageAddress } from "@/lib/place-links";
import { getPlaces } from "@/lib/places";
import { localePath } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import { one, type SearchParams } from "@/types/routes";
import { ChevronRight, Search } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getServerT();
  return { title: t("Search"), robots: { index: false } };
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const t = await getServerT();
  return (
    <div className="search-page site-container flex flex-col gap-6 py-6">
      <h1 className="page-heading">{t("Search")}</h1>
      <Suspense fallback={<SearchForm value="" />}>
        <SearchBox searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<NewsBrowserSkeleton />}>
        <SearchResults searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function SearchForm({ value }: { value: string }) {
  const lang = await getLang();
  const t = await getServerT();
  return (
    <form
      action={localePath(lang, "/search")}
      role="search"
      className="search-form flex gap-2"
    >
      <label htmlFor="search-page-input" className="sr-only">
        {t("Search the news")}
      </label>
      <span className="relative flex-1">
        <Search
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-santan-500"
          aria-hidden
        />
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
      <button
        type="submit"
        className="h-12 rounded-full bg-gula-900 px-6 font-bold text-coconut hover:bg-gula-800 dark:bg-marigold-400 dark:text-gula-900"
      >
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
  if (!q)
    return (
      <p className="text-santan-500">
        {t("Type a word or place above to find stories and places.")}
      </p>
    );
  return (
    <div
      className="search-results flex flex-col gap-8"
      aria-label={t("Results for {query}", { query: q })}
    >
      <PlaceMatches q={q} />
      <section
        className="search-stories flex flex-col gap-3"
        aria-labelledby="search-stories-title"
      >
        <h2 id="search-stories-title" className="text-xl font-black">
          {t("Stories")}
        </h2>
        <NewsBrowser
          basePath="/search"
          searchParams={searchParams}
          hideSearch
          empty={t(
            "Nothing found. Try a shorter word, or the name of a place.",
          )}
        />
      </section>
    </div>
  );
}

/** Places whose name, category or address match, so a search for "laksa" or "plumber" finds somewhere to go too. */
async function PlaceMatches({ q }: { q: string }) {
  const [t, tc, page] = await Promise.all([
    getServerT(),
    getServerTitleCase(),
    getPlaces({ q, page: 1 }),
  ]);
  const cards = page?.data.slice(0, 6) ?? [];
  if (!cards.length) return null;
  return (
    <section
      className="search-places flex flex-col gap-3"
      aria-labelledby="search-places-title"
    >
      <div className="flex items-end justify-between gap-3">
        <h2 id="search-places-title" className="text-xl font-black">
          {tc(t("Businesses and sights"))}
        </h2>
        <Link
          href={pageAddress("business", { q })}
          className="inline-flex items-center gap-0.5 text-sm font-bold text-pandan-700 hover:underline dark:text-pandan-300"
        >
          {tc(t("See all that match"))}
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <li key={card.id}>
            <PlaceCardItem card={card} compact />
          </li>
        ))}
      </ul>
    </section>
  );
}
