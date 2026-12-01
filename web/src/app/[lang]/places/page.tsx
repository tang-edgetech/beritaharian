import { PlacesPageBody, PlacesSkeleton } from "@/components/places/places-page";
import { alternatesFor } from "@/i18n/config";
import { getLang, getServerT } from "@/i18n/server";
import type { SearchParams } from "@/types/routes";
import type { Metadata } from "next";
import { Suspense } from "react";

export async function generateMetadata(): Promise<Metadata> {
  const [t, lang] = await Promise.all([getServerT(), getLang()]);
  return {
    title: t("Places in Melaka"),
    description: t("Hawker stalls, cafés, stays and services across Melaka on one map, with reviews from people who really visited."),
    alternates: alternatesFor(lang, "/places"),
  };
}

export default function PlacesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<PlacesSkeleton />}>
      <PlacesPageBody sectorSlug={null} searchParams={searchParams} />
    </Suspense>
  );
}
