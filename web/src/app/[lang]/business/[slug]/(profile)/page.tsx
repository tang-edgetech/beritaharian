import { toneFor } from "@/components/news/category-tone";
import { MediaImage } from "@/components/news/media-image";
import { ShareButtons } from "@/components/news/share-buttons";
import { WhatsOnStrip } from "@/components/events/whats-on-strip";
import { StandardBanners } from "@/components/home/banner-tiers";
import { businessMetadata, loadBusiness } from "@/components/business-page/load-business";
import { SectionHeading } from "@/components/business-page/section-heading";
import { BusinessFolders } from "@/components/places/business-folders";
import { GoogleSummary } from "@/components/places/google-summary";
import { PlaceActions } from "@/components/places/place-actions";
import { OpenNowLine } from "@/components/places/place-bits";
import { VisitorPhotos } from "@/components/places/place-branch";
import { Contacts, ProfileButton, RatingSummary, leadButton } from "@/components/places/place-sections";
import { ContactLink } from "@/components/places/place-tracker";
import { ReviewItem } from "@/components/places/review-item";
import Link from "@/components/site/link";
import { localePath } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import type { Translate } from "@/i18n/translate";
import { businessHref, categoryHref, directionsUrl, webUrl } from "@/lib/place-links";
import type { RouteParams } from "@/types/routes";
import type { BusinessProfile, PlaceLocation } from "@cendol/api-client";
import { MapView } from "@cendol/map";
import { ArrowRight, Clock, MapPin, Navigation } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

type Props = { params: RouteParams<"slug"> };

export function generateMetadata({ params }: Props): Promise<Metadata> {
  return businessMetadata(params);
}

/** Overview: their story, facts, offers, where they are, a few reviews, what's coming up and photos. */
export default async function BusinessOverviewPage({ params }: Props) {
  const [business, t, tc, lang] = await Promise.all([loadBusiness(params), getServerT(), getServerTitleCase(), getLang()]);
  if (!business) return null; // the header already says it can't be loaded

  const reviewsHref = businessHref(business.slug, "reviews");
  const branchesHref = businessHref(business.slug, "branches");
  const tone = toneFor(business.sector?.color);
  const lead = leadButton(business);
  const hasLead = lead === "landing" || (lead === "official" && Boolean(business.official_website));
  const main = business.locations[0];
  const gallery = business.photos.slice(1, 9);
  const structured = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: business.name,
    description: business.description ?? undefined,
    logo: business.logo?.large ?? undefined,
    image: business.photos.map((p) => p.large).filter(Boolean),
    url: business.official_website ? webUrl(business.official_website) : undefined,
    telephone: business.contacts.phone ?? undefined,
    aggregateRating: business.rating_count ? { "@type": "AggregateRating", ratingValue: business.rating_avg, reviewCount: business.rating_count, bestRating: 5, worstRating: 1 } : undefined,
    location: business.locations.map((l) => ({ "@type": "Place", name: l.label ?? business.name, geo: { "@type": "GeoCoordinates", latitude: l.latitude, longitude: l.longitude }, address: { "@type": "PostalAddress", streetAddress: l.address, postalCode: l.postcode ?? undefined, addressLocality: l.area?.name, addressRegion: "Melaka", addressCountry: "MY" } })),
  };


  return (
    <div className="business-overview flex flex-col gap-10 pt-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, "\\u003c") }} />
      <div className="site-container grid gap-10 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="business-main flex min-w-0 flex-col gap-10">
          {hasLead ? (
            <div className="flex flex-col lg:hidden">
              <ProfileButton place={business} t={t} tc={tc} />
            </div>
          ) : null}
          <section className="business-about flex flex-col gap-3" aria-labelledby="about-title">
            <SectionHeading id="about-title">{tc(t("About {name}", { name: business.name }))}</SectionHeading>
            {business.description ? (
              <p className="business-description text-lg leading-relaxed whitespace-pre-line text-santan-800 first-letter:float-left first-letter:mr-2 first-letter:font-headline first-letter:text-5xl first-letter:leading-none first-letter:font-semibold first-letter:text-pandan-700 dark:text-santan-100 dark:first-letter:text-marigold-400">
                {business.description}
              </p>
            ) : (
              <p className="rounded-card bg-santan-100 p-5 text-santan-600 dark:bg-santan-900 dark:text-santan-300">{t("The owner hasn't told their story yet.")}</p>
            )}
            {business.details.length ? (
              <dl className="business-facts mt-2 grid gap-3 sm:grid-cols-2">
                {business.details.map((d) => (
                  <div key={d.key} className="flex flex-col rounded-xl border border-santan-200 px-4 py-3 dark:border-santan-800">
                    <dt className="text-xs font-bold tracking-wide text-santan-500 uppercase">{d.label}</dt>
                    <dd className="font-semibold">{d.display}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </section>

          {business.promotions.length ? (
            <section className="business-promotions flex flex-col gap-3" aria-labelledby="offers-title">
              <SectionHeading id="offers-title">{tc(t("Offers and promotions"))}</SectionHeading>
              <StandardBanners banners={business.promotions} />
            </section>
          ) : null}

          <section className="business-branches flex flex-col gap-4" aria-labelledby="branches-title">
            <SectionHeading id="branches-title" action={<Link href={branchesHref} className={`text-sm font-bold ${tone.text} hover:underline`}>{tc(t("Opening hours and map"))}</Link>}>
              {business.locations.length > 1 ? tc(t("{count} branches", { count: business.locations.length })) : tc(t("Where to find them"))}
            </SectionHeading>
            <ul className="grid gap-3 sm:grid-cols-2">
              {business.locations.slice(0, 4).map((l) => (
                <li key={l.id}>
                  <BranchCard location={l} business={business} t={t} tc={tc} />
                </li>
              ))}
            </ul>
            {business.locations.length > 4 ? (
              <Link href={branchesHref} className={`self-start text-sm font-bold ${tone.text} hover:underline`}>
                {tc(t("See all {count} branches", { count: business.locations.length }))}
              </Link>
            ) : null}
          </section>

          <section className="business-reputation flex flex-col gap-3" aria-labelledby="reputation-title">
            <SectionHeading
              id="reputation-title"
              action={
                business.rating_count ? (
                  <Link href={reviewsHref} className={`text-sm font-bold ${tone.text} hover:underline`}>
                    {tc(t("All {count} reviews", { count: business.rating_count }))}
                  </Link>
                ) : null
              }
            >
              {tc(t("What people say"))}
            </SectionHeading>
            {business.rating_count ? <RatingSummary place={business} t={t} tc={tc} /> : null}
            {business.reviews.length ? (
              <div className="flex flex-col">
                {business.reviews.slice(0, 3).map((review) => (
                  <ReviewItem key={review.id} review={review} slug={business.slug} />
                ))}
              </div>
            ) : (
              <p className="rounded-card bg-santan-100 p-5 text-santan-700 dark:bg-santan-900 dark:text-santan-200">{t("No reviews yet. Been there? Be the first to say how it was.")}</p>
            )}
          </section>

          <Suspense fallback={null}>
            <GoogleSummary slug={business.slug} />
          </Suspense>

          {business.events?.length ? <WhatsOnStrip events={business.events} id="business-events" narrow title={tc(t("Coming up at {name}", { name: business.name }))} /> : null}

          {gallery.length ? (
            <section className="business-gallery flex flex-col gap-3" aria-labelledby="gallery-title">
              <SectionHeading id="gallery-title">{tc(t("Photos"))}</SectionHeading>
              <ul className="grid auto-rows-[9rem] grid-cols-2 gap-2 sm:auto-rows-[11rem] sm:grid-cols-4">
                {gallery.map((p, i) => (
                  <li key={p.id} className={i === 0 ? "col-span-2 row-span-2" : ""}>
                    <a href={p.large ?? p.card ?? "#"} target="_blank" rel="noreferrer" title={t("Open the full photo")} className="group block size-full overflow-hidden rounded-xl">
                      <MediaImage media={p} sizes="(min-width: 640px) 25vw, 50vw" className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <VisitorPhotos place={business} t={t} tc={tc} />
        </div>

        <aside className="business-side flex flex-col gap-6 lg:sticky lg:top-48 lg:self-start">
          {hasLead ? (
            <div className="hidden flex-col lg:flex">
              <ProfileButton place={business} t={t} tc={tc} />
            </div>
          ) : null}
          <PlaceActions slug={business.slug} placeId={business.id} base={businessHref(business.slug)} isClaimed={business.is_claimed} />
          <Contacts place={business} t={t} tc={tc} />
          {main ? (
            <section className="business-map flex flex-col gap-3 rounded-card border border-santan-200 p-4 dark:border-santan-800" aria-labelledby="map-title">
              <h2 id="map-title" className="headline text-xl">
                {tc(t("On the map"))}
              </h2>
              <MapView
                loadingLabel={t("Loading map…")}
                label={t("Map showing {name}", { name: business.name })}
                pins={business.locations.map((l) => ({ id: l.id, latitude: l.latitude, longitude: l.longitude, label: l.label ? `${business.name}, ${l.label}` : business.name, tone: business.sector?.color ?? "marigold" }))}
                center={{ latitude: main.latitude, longitude: main.longitude }}
                zoom={business.locations.length > 1 ? 12 : 15}
                className="h-48 rounded-xl"
              />
              <Link href={branchesHref} className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-santan-300 text-sm font-bold hover:bg-santan-100 dark:border-santan-700 dark:hover:bg-santan-800">
                <MapPin className="size-4" aria-hidden />
                {business.locations.length > 1 ? tc(t("Branches & map")) : tc(t("Hours & map"))}
              </Link>
            </section>
          ) : null}
          <ShareButtons title={business.name} path={localePath(lang, businessHref(business.slug))} />
        </aside>
      </div>

      {business.related.length ? (
        <section className="business-related site-container flex flex-col gap-4" aria-labelledby="related-title">
          <SectionHeading id="related-title" action={business.sector ? <Link href={categoryHref(business.sector)} className={`text-sm font-bold ${tone.text} hover:underline`}>{tc(t("See all"))}</Link> : null}>
            {business.sector ? tc(t("More {sector} businesses", { sector: business.sector.name.toLowerCase() })) : tc(t("More businesses"))}
          </SectionHeading>
          <BusinessFolders cards={business.related.slice(0, 3)} mixColours />
        </section>
      ) : null}
    </div>
  );
}

function BranchCard({ location, business, t, tc }: { location: PlaceLocation; business: BusinessProfile; t: Translate; tc: (text: string) => string }) {
return (
    <div className="business-branch flex h-full flex-col gap-2 rounded-card border border-santan-200 bg-white p-4 dark:border-santan-800 dark:bg-santan-900">
      <h3 className="headline text-xl">{location.label ?? location.area?.name ?? business.name}</h3>
      <p className="flex gap-2 text-sm text-santan-700 dark:text-santan-200">
        <MapPin className="mt-0.5 size-4 shrink-0 text-santan-500" aria-hidden />
        <span>
          {location.address}
          {location.postcode ? `, ${location.postcode}` : ""}
        </span>
      </p>
      <OpenNowLine open={location.open_now} label={location.hours_today} />
      <div className="mt-auto flex flex-wrap gap-2 pt-2">
        <ContactLink slug={business.slug} href={directionsUrl(location.latitude, location.longitude)} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-pandan-700 px-3 text-sm font-bold text-white hover:bg-pandan-800">
          <Navigation className="size-4" aria-hidden />
          {tc(t("Directions"))}
        </ContactLink>
        <Link href={`${businessHref(business.slug, "branches")}#branch-${location.id}`} className="inline-flex h-9 items-center gap-1 rounded-full border border-santan-300 px-3 text-sm font-semibold hover:bg-santan-100 dark:border-santan-700 dark:hover:bg-santan-800">
          <Clock className="size-4" aria-hidden />
          {tc(t("All hours"))}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
