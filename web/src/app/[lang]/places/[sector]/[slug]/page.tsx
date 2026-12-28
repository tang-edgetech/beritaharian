import { toneFor } from "@/components/news/category-tone";
import { MediaImage } from "@/components/news/media-image";
import { OpenNowLine, SectorChip, Stars, SupporterBadge } from "@/components/places/place-bits";
import { Contacts, PhotoStrip, ProfileButton, RatingSummary, leadButton } from "@/components/places/place-sections";
import { PlaceViewCounter } from "@/components/places/place-tracker";
import { BranchDetail, VisitorPhotos } from "@/components/places/place-branch";
import { PlaceActions } from "@/components/places/place-actions";
import { GoogleSummary } from "@/components/places/google-summary";
import { PlaceStories } from "@/components/places/place-stories";
import { ReviewItem } from "@/components/places/review-item";
import { FlashMessage } from "@/components/site/flash-message";
import { alternatesFor, localePath } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import type { Translate } from "@/i18n/translate";
import { businessHref, placeHref, ratingText, webUrl } from "@/lib/place-links";
import { getPlace } from "@/lib/places";
import type { RouteParams } from "@/types/routes";
import type { PlaceDetail } from "@cendol/api-client";
import { ArrowLeft, ArrowRight, Building2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/site/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";

type Props = { params: RouteParams<"sector" | "slug"> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [place, t, tc, lang] = await Promise.all([getPlace(slug), getServerT(), getServerTitleCase(), getLang()]);
  if (!place || place === "not-found") return { title: tc(t("Place not found")) };
  const where = place.locations[0]?.area?.name ?? "Melaka";
  const description = (place.description ?? t("{sector} in {area}.", { sector: place.sector?.name ?? t("Place"), area: where })).slice(0, 160);
  return {
    title: `${place.name}, ${where}`,
    description,
    alternates: alternatesFor(lang, placeHref(place.sector?.slug, place.slug)),
    openGraph: { type: "website", title: place.name, description, images: place.photos[0]?.large ? [{ url: place.photos[0].large, alt: place.photos[0].alt }] : undefined },
  };
}

export default function PlacePage({ params }: Props) {
  return (
    <Suspense fallback={<PlaceSkeleton />}>
      <PlaceContent params={params} />
    </Suspense>
  );
}

async function PlaceContent({ params }: Props) {
  const { sector, slug } = await params;
  const [place, t, tc, lang] = await Promise.all([getPlace(slug), getServerT(), getServerTitleCase(), getLang()]);
  if (place === "not-found") notFound();
  if (!place) {
    return (
      <div className="site-container py-16">
        <h1 className="page-heading">{tc(t("This place is taking a moment"))}</h1>
        <p className="page-lead mt-2">{t("We couldn't load it. Please refresh in a minute.")}</p>
      </div>
    );
  }
  // the place moved to another sector: send readers (and search engines) to the right address
  if (place.sector && place.sector.slug !== sector) permanentRedirect(localePath(lang, placeHref(place.sector.slug, place.slug)));

  const base = placeHref(place.sector?.slug, place.slug);
  const tone = toneFor(place.sector?.color);
  const lead = leadButton(place);
  const hasLead = lead === "landing" || (lead === "official" && Boolean(place.official_website));
  const primary = place.locations[0];
  const structured = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: place.name,
    description: place.description ?? undefined,
    image: place.photos.map((p) => p.large).filter(Boolean),
    telephone: place.contacts.phone ?? primary?.phone ?? undefined,
    url: place.contacts.website ? webUrl(place.contacts.website) : undefined,
    address: primary ? { "@type": "PostalAddress", streetAddress: primary.address, postalCode: primary.postcode ?? undefined, addressLocality: primary.area?.name, addressRegion: "Melaka", addressCountry: "MY" } : undefined,
    geo: primary ? { "@type": "GeoCoordinates", latitude: primary.latitude, longitude: primary.longitude } : undefined,
    aggregateRating: place.rating_count ? { "@type": "AggregateRating", ratingValue: place.rating_avg, reviewCount: place.rating_count, bestRating: 5, worstRating: 1 } : undefined,
  };

  return (
    <article className="place-page flex flex-col gap-8 pt-4 pb-4">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, "\\u003c") }} />
      <PlaceViewCounter slug={place.slug} />

      <div className="site-container flex flex-col gap-4">
        <Link href={place.sector ? `/places/${place.sector.slug}` : "/places"} className="back-link inline-flex items-center gap-1 self-start text-sm font-semibold text-santan-600 hover:underline dark:text-santan-300">
          <ArrowLeft className="size-4" aria-hidden />
          {place.sector ? t("All {sector}", { sector: place.sector.name.toLowerCase() }) : tc(t("All places"))}
        </Link>
        <FlashMessage />
        <PhotoStrip place={place} t={t} />
      </div>

      <div className="site-container grid gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="place-main flex min-w-0 flex-col gap-8">
          <header className="place-header flex flex-col gap-3">
            <div className="flex items-center gap-3">
              {place.logo ? <MediaImage media={place.logo} sizes="64px" className="size-14 shrink-0 rounded-xl border border-santan-200 object-cover dark:border-santan-800" /> : null}
              <SectorChip sector={place.sector} />
              {place.is_supporter ? <SupporterBadge /> : null}
            </div>
            <h1 className="place-title font-display text-3xl leading-tight font-black text-balance text-gula-900 sm:text-4xl dark:text-coconut">{place.name}</h1>
            <a href="#reviews" className="place-rating-line inline-flex flex-wrap items-center gap-2 self-start hover:underline">
              {place.rating_count ? <Stars value={place.rating_avg} size="md" /> : null}
              <span className="font-bold">{ratingText(t, place.rating_avg, place.rating_count)}</span>
            </a>
            {primary ? <OpenNowLine open={primary.open_now} label={primary.hours_today} /> : null}
            {place.description ? <p className="place-description text-lg whitespace-pre-line text-santan-700 dark:text-santan-200">{place.description}</p> : null}
            {/* the lead button sits in the side column on wide screens; on phones it would fall below the reviews */}
            {hasLead ? (
              <div className="place-lead-button-phone flex flex-col lg:hidden">
                <ProfileButton place={place} t={t} tc={tc} />
              </div>
            ) : null}
          </header>

          {place.details.length ? (
            <section className="place-details flex flex-col gap-3" aria-labelledby="details-title">
              <h2 id="details-title" className={`border-b-2 border-gula-900 pb-1 font-display text-xl font-black dark:border-santan-200`}>
                {tc(t("Good to know"))}
              </h2>
              <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
                {place.details.map((d) => (
                  <div key={d.key} className="place-detail flex justify-between gap-3 border-b border-dotted border-santan-300 py-1.5 dark:border-santan-700">
                    <dt className="text-santan-600 dark:text-santan-300">{d.label}</dt>
                    <dd className="text-right font-semibold">{d.display}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}

          <section className="place-branches flex flex-col gap-4" aria-labelledby="branches-title">
            <h2 id="branches-title" className="border-b-2 border-gula-900 pb-1 font-display text-xl font-black dark:border-santan-200">
              {place.locations.length > 1 ? tc(t("{count} branches", { count: place.locations.length })) : tc(t("Where & when"))}
            </h2>
            {place.locations.map((location) => (
              <BranchDetail key={location.id} location={location} name={place.name} slug={place.slug} tone={place.sector?.color} t={t} tc={tc} />
            ))}
          </section>

          <VisitorPhotos place={place} t={t} tc={tc} />

          <Suspense fallback={null}>
            <GoogleSummary slug={place.slug} />
          </Suspense>

          <PlaceStories stories={place.stories} />

          <section id="reviews" className="place-reviews flex scroll-mt-20 flex-col gap-2" aria-labelledby="reviews-title">
            <div className="flex items-end justify-between gap-3 border-b-2 border-gula-900 pb-1 dark:border-santan-200">
              <h2 id="reviews-title" className="font-display text-xl font-black">
                {tc(t("Reviews"))}
              </h2>
              {place.rating_count > place.reviews.length ? (
                <Link href={`${base}/reviews`} className={`text-sm font-bold ${tone.text} hover:underline`}>
                  {tc(t("All {count} reviews", { count: place.rating_count }))}
                </Link>
              ) : null}
            </div>
            {place.rating_count ? <RatingSummary place={place} t={t} tc={tc} /> : null}
            {place.reviews.length ? (
              <div className="place-review-list flex flex-col">
                {place.reviews.map((review) => (
                  <ReviewItem key={review.id} review={review} slug={place.slug} />
                ))}
              </div>
            ) : (
              <p className="rounded-card bg-santan-100 p-5 text-santan-600 dark:bg-santan-900 dark:text-santan-300">{t("No reviews yet. Been here? Be the first to say how it was.")}</p>
            )}
            <p className="text-xs text-santan-500">{t("Every review here comes with proof of a visit: a receipt checked by our team or a check-in at the place.")}</p>
          </section>
        </div>

        <aside className="place-side flex flex-col gap-6 lg:sticky lg:top-4 lg:self-start">
          <PlaceActions slug={place.slug} placeId={place.id} base={base} isClaimed={place.is_claimed} />
          <AboutBusiness place={place} t={t} tc={tc} />
          {hasLead ? (
            <div className="place-lead-button hidden flex-col lg:flex">
              <ProfileButton place={place} t={t} tc={tc} />
            </div>
          ) : null}
          <Contacts place={place} t={t} tc={tc} />
        </aside>
      </div>
    </article>
  );
}

/** This page is about finding the place; the business's own page tells its story, all its branches and its news. */
function AboutBusiness({ place, t, tc }: { place: PlaceDetail; t: Translate; tc: (text: string) => string }) {
  return (
    <Link
      href={businessHref(place.slug)}
      className="place-about-business group flex items-center gap-3 rounded-card border border-santan-200 bg-white p-4 hover:border-pandan-500 hover:shadow-md dark:border-santan-800 dark:bg-santan-900"
    >
      {place.logo ? (
        <MediaImage media={place.logo} sizes="48px" className="size-12 shrink-0 rounded-xl border border-santan-200 object-cover dark:border-santan-800" />
      ) : (
        <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-xl bg-pandan-100 text-pandan-800 dark:bg-pandan-900 dark:text-pandan-200">
          <Building2 className="size-6" aria-hidden />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-xs font-bold tracking-wide text-santan-500 uppercase">{tc(t("About the business"))}</span>
        <span className="truncate font-display font-black text-gula-900 group-hover:underline dark:text-coconut">{place.name}</span>
        <span className="text-sm text-santan-600 dark:text-santan-300">{place.locations.length > 1 ? t("Its story, all {count} branches and news", { count: place.locations.length }) : t("Its story, offers and news")}</span>
      </span>
      <ArrowRight className="size-5 shrink-0 text-santan-500 transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

function PlaceSkeleton() {
  return (
    <div className="place-page site-container flex flex-col gap-6 pt-6" aria-busy>
      <div className="h-64 animate-pulse rounded-card bg-santan-100 dark:bg-santan-900" />
      <div className="h-10 w-2/3 animate-pulse rounded-xl bg-santan-200 dark:bg-santan-800" />
      <div className="h-40 animate-pulse rounded-card bg-santan-100 dark:bg-santan-900" />
    </div>
  );
}
