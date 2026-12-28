import { PlacesPageBody, PlacesSkeleton } from "@/components/places/places-page";
import { alternatesFor } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import { categoryHref } from "@/lib/place-links";
import { getSectors } from "@/lib/places";
import type { RouteParams, SearchParams } from "@/types/routes";
import type { Metadata } from "next";
import { Suspense } from "react";

type Props = { params: RouteParams<"sector">; searchParams: SearchParams };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { sector: slug } = await params;
  const [t, tc, lang, sectors] = await Promise.all([getServerT(), getServerTitleCase(), getLang(), getSectors()]);
  const sector = sectors.find((s) => s.slug === slug);
  if (!sector) return { title: tc(t("Businesses")) };
  return {
    title: t("{sector} in Melaka", { sector: sector.name }),
    description: sector.description ?? undefined,
    alternates: alternatesFor(lang, categoryHref(sector)),
  };
}

/** One kind of business (plumbers, cafes): a list that opens each business's own page. */
export default function BusinessCategoryPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<PlacesSkeleton />}>
      <SectorBody params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function SectorBody({ params, searchParams }: Props) {
  const { sector } = await params;
  return <PlacesPageBody section="business" sectorSlug={sector} searchParams={searchParams} />;
}
