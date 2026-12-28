import { getAreas } from "@/lib/news";
import { categoryHref, filtersFromSearch, pageAddress, type ListSection, type PlaceFilters } from "@/lib/place-links";
import { getPins, getPlaces, getQuickPicks, getSectors } from "@/lib/places";
import Link from "@/components/site/link";
import { ArrowLeft, ChevronRight, MapPinned } from "lucide-react";
import { one, type SearchParams } from "@/types/routes";
import { localePath } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import { notFound, redirect } from "next/navigation";
import { MapTabs } from "./map-tabs";
import { PlacesExplorer } from "./places-explorer";
import { FlashMessage } from "../site/flash-message";
import { SponsoredSlotBlock } from "../sponsored/sponsored-bits";
import { FeaturedStrip } from "./featured-strip";
import { Suspense } from "react";

const BACK: Record<ListSection, { href: string; label: string }> = {
  business: { href: "/business", label: msg("Business in Melaka") },
  map: { href: "/map", label: msg("Map of Melaka") },
  sights: { href: "/map", label: msg("Map of Melaka") },
  places: { href: "/", label: msg("Home") },
};

/**
 * The body of every list: a business category, the map's list view, sights, and the archived Places pages.
 * The first page is rendered here for search engines. Business categories come from the address (/business/category/plumber);
 * the map's lists take theirs from ?sector=.
 */
export async function PlacesPageBody({ section, sectorSlug = null, searchParams }: { section: ListSection; sectorSlug?: string | null; searchParams: SearchParams }) {
  const [sectors, quickPicks, areas, search, t, tc, lang] = await Promise.all([getSectors(), getQuickPicks(), getAreas(), searchParams, getServerT(), getServerTitleCase(), getLang()]);
  const onMap = section === "map" || section === "sights";
  const wanted = onMap ? one(search.sector) : sectorSlug;
  const sector = wanted ? (sectors.find((s) => s.slug === wanted && (section !== "sights" || s.is_sight)) ?? null) : null;
  // the categories may be out of reach for a moment (an empty list): only a real list can say "no such category"
  if (sectorSlug && !sector && sectors.length) notFound();
  if (section === "business" && sector?.is_sight) redirect(localePath(lang, categoryHref(sector)));

  const main = section !== "sights" && sector?.parent ? (sectors.find((s) => s.slug === sector.parent && !(section === "business" && s.is_sight)) ?? null) : null;
  const filters: PlaceFilters = { ...filtersFromSearch(search, sector), sights: section === "sights" || undefined, one_each: section === "business" || undefined };
  const [page, pins] = await Promise.all([getPlaces(filters), section === "business" ? [] : getPins(filters)]);
  const back = BACK[section];
  const title = {
    business: sector?.name ?? tc(t("Business directory")),
    map: sector?.name ?? tc(t("Businesses and sights in Melaka")),
    sights: sector?.name ?? tc(t("Sights in Melaka")),
    places: sector?.name ?? tc(t("Places in Melaka")),
  }[section];

  return (
    <div className={`places-page places-page-${section} site-container flex flex-col gap-5 pt-6`}>
      <FlashMessage />
      <header className="places-header flex flex-col gap-3">
        <nav className="places-breadcrumb flex flex-wrap items-center gap-1 text-sm font-semibold text-santan-600 dark:text-santan-300" aria-label={t("Breadcrumb")}>
          <Link href={back.href} className="back-link inline-flex items-center gap-1 hover:underline">
            <ArrowLeft className="size-4" aria-hidden />
            {tc(t(back.label))}
          </Link>
          {main ? (
            <>
              <ChevronRight className="size-3.5" aria-hidden />
              <Link href={pageAddress(section, { sector: main.slug })} className="hover:underline">
                {main.name}
              </Link>
            </>
          ) : null}
        </nav>
        {onMap ? <MapTabs current={section === "sights" ? "sights" : "list"} /> : null}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="headline text-4xl text-gula-900 sm:text-5xl dark:text-coconut">{title}</h1>
            <p className="page-lead">
              {sector?.description ??
                (section === "sights"
                  ? t("Museums, parks and landmarks around Melaka, with opening hours and how to get there.")
                  : section === "business"
                    ? t("Opening hours, directions and reviews from people who really visited.")
                    : t("Hawker stalls, cafés, stays and services across Melaka. Reviews come only from people who really visited."))}
            </p>
          </div>
          {section === "business" ? (
            <Link
              href={pageAddress("map", { ...filters, page: undefined })}
              className="see-on-map inline-flex h-10 items-center gap-1.5 rounded-full border border-santan-300 px-4 text-sm font-bold hover:bg-santan-100 dark:border-santan-700 dark:hover:bg-santan-800"
            >
              <MapPinned className="size-4" aria-hidden />
              {tc(t("See these on the map"))}
            </Link>
          ) : null}
        </div>
      </header>
      <PlacesExplorer
        section={section}
        sectors={sectors}
        quickPicks={quickPicks}
        areas={areas}
        sector={sector}
        filters={filters}
        page={page}
        pins={pins}
        sponsored={
          // paid spots sit in their own labelled boxes above the list; the list and map pins stay in their normal order
          <Suspense fallback={null}>
            {sector ? <FeaturedStrip sector={sector.slug} limit={4} compact /> : null}
            {sector ? (
              <SponsoredSlotBlock slot="sector_top" sector={sector.slug} label={t("Sponsored: {sector}", { sector: sector.name })} />
            ) : (
              <SponsoredSlotBlock slot="shoutout_strip" />
            )}
            {filters.area ? <SponsoredSlotBlock slot="area_top" area={filters.area} label={t("Sponsored places in this area")} /> : null}
          </Suspense>
        }
      />
    </div>
  );
}

export function PlacesSkeleton() {
  return (
    <div className="places-page site-container flex flex-col gap-5 pt-6" aria-busy>
      <div className="h-10 w-64 animate-pulse rounded-xl bg-santan-200 dark:bg-santan-800" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="flex flex-col gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-card bg-santan-100 dark:bg-santan-900" />
          ))}
        </div>
        <div className="order-first h-[42vh] animate-pulse rounded-card bg-santan-100 lg:order-last lg:h-[70vh] dark:bg-santan-900" />
      </div>
    </div>
  );
}
