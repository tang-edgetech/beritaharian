import { ClaimForm } from "@/components/places/claim-form";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import { placeHref } from "@/lib/place-links";
import { getPlace } from "@/lib/places";
import type { RouteParams } from "@/types/routes";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

type Props = { params: RouteParams<"sector" | "slug"> };

export async function generateMetadata(): Promise<Metadata> {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  return { title: tc(t("Claim this place")), robots: { index: false } };
}

export default function ClaimPage({ params }: Props) {
  return (
    <Suspense fallback={<div className="site-container h-96 animate-pulse py-6" aria-busy />}>
      <Body params={params} />
    </Suspense>
  );
}

async function Body({ params }: Props) {
  const { slug } = await params;
  const [place, t] = await Promise.all([getPlace(slug), getServerT()]);
  if (place === "not-found") notFound();
  if (!place) return <p className="site-container py-16">{t("We couldn't load this place. Please refresh in a minute.")}</p>;
  return <ClaimForm slug={place.slug} name={place.name} base={placeHref(place.sector?.slug, place.slug)} />;
}
