import { PlacesPageBody, PlacesSkeleton } from "@/components/places/places-page";
import { alternatesFor } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import type { SearchParams } from "@/types/routes";
import type { Metadata } from "next";
import { Suspense } from "react";

export async function generateMetadata(): Promise<Metadata> {
  const [t, tc, lang] = await Promise.all([getServerT(), getServerTitleCase(), getLang()]);
  return {
    title: tc(t("Businesses and sights in Melaka")),
    description: t("Hawker stalls, cafés, stays and services across Melaka on one map, with reviews from people who really visited."),
    alternates: alternatesFor(lang, "/map/list"),
  };
}

/** The map as a list: every business and sight, with the map beside it. */
export default function MapListPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<PlacesSkeleton />}>
      <PlacesPageBody section="map" searchParams={searchParams} />
    </Suspense>
  );
}
