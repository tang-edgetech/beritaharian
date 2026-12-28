import { Stars } from "@/components/places/place-bits";
import { ReviewsList } from "@/components/places/reviews-list";
import { alternatesFor, localePath } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import { placeHref, ratingText } from "@/lib/place-links";
import { getPlace } from "@/lib/places";
import type { RouteParams, SearchParams } from "@/types/routes";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/site/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";

type Props = { params: RouteParams<"sector" | "slug">; searchParams: SearchParams };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [place, t, tc, lang] = await Promise.all([getPlace(slug), getServerT(), getServerTitleCase(), getLang()]);
  if (!place || place === "not-found") return { title: tc(t("Reviews")) };
  return { title: t("Reviews of {name}", { name: place.name }), alternates: alternatesFor(lang, `${placeHref(place.sector?.slug, place.slug)}/reviews`) };
}

export default function PlaceReviewsPage(props: Props) {
  return (
    <Suspense fallback={<div className="site-container h-96 animate-pulse py-6" aria-busy />}>
      <Reviews {...props} />
    </Suspense>
  );
}

async function Reviews({ params, searchParams }: Props) {
  const { sector, slug } = await params;
  const [place, t, lang] = await Promise.all([getPlace(slug), getServerT(), getLang()]);
  if (place === "not-found") notFound();
  if (!place) return <p className="site-container py-16">{t("We couldn't load these reviews. Please refresh in a minute.")}</p>;
  const base = placeHref(place.sector?.slug, place.slug);
  if (place.sector && place.sector.slug !== sector) permanentRedirect(localePath(lang, `${base}/reviews`));

  return (
    <div className="place-reviews-page site-container flex flex-col gap-5 pt-4">
      <Link href={base} className="back-link inline-flex items-center gap-1 self-start text-sm font-semibold text-santan-600 hover:underline dark:text-santan-300">
        <ArrowLeft className="size-4" aria-hidden />
        {t("Back to {name}", { name: place.name })}
      </Link>
      <header className="flex flex-col gap-2">
        <h1 className="page-heading">{t("Reviews of {name}", { name: place.name })}</h1>
        <p className="flex flex-wrap items-center gap-2">
          {place.rating_count ? <Stars value={place.rating_avg} size="md" /> : null}
          <span className="font-bold">{ratingText(t, place.rating_avg, place.rating_count)}</span>
        </p>
      </header>

      <ReviewsList place={place} path={`${base}/reviews`} searchParams={searchParams} />
    </div>
  );
}
