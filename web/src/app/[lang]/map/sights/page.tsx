import { PlacesPageBody, PlacesSkeleton } from "@/components/places/places-page";
import { alternatesFor } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import type { SearchParams } from "@/types/routes";
import type { Metadata } from "next";
import { Suspense } from "react";

export async function generateMetadata(): Promise<Metadata> {
  const [t, tc, lang] = await Promise.all([getServerT(), getServerTitleCase(), getLang()]);
  return {
    title: tc(t("Sights in Melaka")),
    description: t("Museums, parks and landmarks around Melaka, with opening hours and how to get there."),
    alternates: alternatesFor(lang, "/map/sights"),
  };
}

/** Museums, parks and landmarks: places to see, listed under Map. */
export default function SightsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<PlacesSkeleton />}>
      <PlacesPageBody section="sights" searchParams={searchParams} />
    </Suspense>
  );
}
