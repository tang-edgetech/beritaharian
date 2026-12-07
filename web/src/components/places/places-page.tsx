import { getAreas } from "@/lib/news";
import { filtersFromSearch } from "@/lib/place-links";
import { getPins, getPlaces, getQuickPicks, getSectors } from "@/lib/places";
import Link from "@/components/site/link";
import { ChevronRight } from "lucide-react";
import type { SearchParams } from "@/types/routes";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import { notFound } from "next/navigation";
import { PlacesExplorer } from "./places-explorer";
import { FlashMessage } from "../site/flash-message";
import { SponsoredSlotBlock } from "../sponsored/sponsored-bits";
import { FeaturedStrip } from "./featured-strip";
import { Suspense } from "react";

/** The Peta Melaka list page, shared by /places and /places/[sector]. The first page is rendered here for search engines. */
export async function PlacesPageBody({ sectorSlug, searchParams }: { sectorSlug: string | null; searchParams: SearchParams }) {
  const [sectors, quickPicks, areas, search, t, tc] = await Promise.all([getSectors(), getQuickPicks(), getAreas(), searchParams, getServerT(), getServerTitleCase()]);
  const sector = sectorSlug ? (sectors.find((s) => s.slug === sectorSlug) ?? null) : null;
  if (sectorSlug && !sector) notFound();

  const main = sector?.parent ? (sectors.find((s) => s.slug === sector.parent) ?? null) : null;
  const filters = filtersFromSearch(search, sector);
  const [page, pins] = await Promise.all([getPlaces(filters), getPins(filters)]);

  return (
    <div className="places-page site-container flex flex-col gap-5 pt-6">
      <FlashMessage />
      <header className="places-header flex flex-col gap-1">
        {sector ? (
          <nav className="places-breadcrumb flex flex-wrap items-center gap-1 text-sm text-santan-500" aria-label={t("Breadcrumb")}>
            <Link href="/places" className="hover:underline">
              {tc(t("Places"))}
            </Link>
            {main ? (
              <>
                <ChevronRight className="size-3.5" aria-hidden />
                <Link href={`/places/${main.slug}`} className="hover:underline">
                  {main.name}
                </Link>
              </>
            ) : null}
          </nav>
        ) : null}
        <h1 className="page-heading">{sector ? sector.name : tc(t("Places in Melaka"))}</h1>
        <p className="page-lead">
          {sector?.description ?? t("Hawker stalls, cafés, stays and services across Melaka. Reviews come only from people who really visited.")}
        </p>
      </header>
      <PlacesExplorer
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
