import { toneFor } from "@/components/news/category-tone";
import { MediaImage } from "@/components/news/media-image";
import { ShareButtons } from "@/components/news/share-buttons";
import { WhatsOnStrip } from "@/components/events/whats-on-strip";
import { StandardBanners } from "@/components/home/banner-tiers";
import { BusinessCardItem } from "@/components/places/business-card";
import { OpenNowLine, SectorChip, Stars, SupporterBadge } from "@/components/places/place-bits";
import { Contacts, ProfileButton, RatingSummary, leadButton } from "@/components/places/place-sections";
import { PlaceStories } from "@/components/places/place-stories";
import { ContactLink, PlaceViewCounter } from "@/components/places/place-tracker";
import { ReviewItem } from "@/components/places/review-item";
import Link from "@/components/site/link";
import { alternatesFor, localePath } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import { plural, type Translate } from "@/i18n/translate";
import { businessHref, directionsUrl, placeHref, ratingText, telUrl, webUrl, whatsappUrl } from "@/lib/place-links";
import { getBusiness } from "@/lib/places";
import type { RouteParams } from "@/types/routes";
import type { BusinessProfile, PlaceLocation } from "@cendol/api-client";
import { MapView } from "@cendol/map";
import { ArrowLeft, ArrowRight, BadgeCheck, CalendarDays, MapPin, MessageCircle, Navigation, Phone, Store } from "lucide-react";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";

type Props = { params: RouteParams<"slug"> };

/** Owner tools used to live at /business/{id}/… (a 26-character id); those links now go to /my-business. */
const OWNER_ID = /^[0-9a-hjkmnp-tv-z]{26}$/i;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (OWNER_ID.test(slug)) return {};
  const [business, t, tc, lang] = await Promise.all([getBusiness(slug), getServerT(), getServerTitleCase(), getLang()]);
  if (!business || business === "not-found") return { title: tc(t("Business not found")) };
  const where = business.locations[0]?.area?.name ?? "Melaka";
  const description = (business.description ?? t("{sector} in {area}.", { sector: business.sector?.name ?? t("Business"), area: where })).slice(0, 160);
  return {
    title: `${business.name} · ${business.sector?.name ?? t("Business")}`,
    description,
    alternates: alternatesFor(lang, businessHref(business.slug)),
    openGraph: { type: "website", title: business.name, description, images: business.photos[0]?.large ? [{ url: business.photos[0].large, alt: business.photos[0].alt }] : undefined },
  };
}

export default function BusinessPage({ params }: Props) {
  return (
    <Suspense fallback={<BusinessSkeleton />}>
      <BusinessContent params={params} />
    </Suspense>
  );
}

async function BusinessContent({ params }: Props) {
  const { slug } = await params;
  const lang = await getLang();
  if (OWNER_ID.test(slug)) permanentRedirect(localePath(lang, `/my-business/${slug}`));
  const [business, t, tc] = await Promise.all([getBusiness(slug), getServerT(), getServerTitleCase()]);
  if (business === "not-found") notFound();
  if (!business) {
    return (
      <div className="site-container py-16">
        <h1 className="page-heading">{tc(t("This business is taking a moment"))}</h1>
        <p className="page-lead mt-2">{t("We couldn't load it. Please refresh in a minute.")}</p>
      </div>
    );
  }

  const placePath = placeHref(business.sector?.slug, business.slug);
  const tone = toneFor(business.sector?.color);
  const lead = leadButton(business);
  const hasLead = lead === "landing" || (lead === "official" && Boolean(business.official_website));
  const main = business.locations[0];
  const areas = [...new Set(business.locations.map((l) => l.area?.name).filter(Boolean))] as string[];
  const cover = business.photos[0] ?? business.community_photos?.[0] ?? null;
  const gallery = [...business.photos.slice(1), ...(business.community_photos ?? [])].slice(0, 8);
  const since = business.created_at ? new Date(business.created_at).getFullYear() : null;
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
    location: business.locations.map((l) => ({ "@type": "Place", name: l.label ?? business.name, address: { "@type": "PostalAddress", streetAddress: l.address, postalCode: l.postcode ?? undefined, addressLocality: l.area?.name, addressRegion: "Melaka", addressCountry: "MY" } })),
  };

  return (
    <article className="business-profile flex flex-col gap-10 pb-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, "\\u003c") }} />
      <PlaceViewCounter slug={business.slug} />

      {/* the big picture, logo and name */}
      <header className="business-hero relative isolate overflow-hidden bg-gula-900 text-coconut">
        {cover ? (
          <MediaImage media={cover} sizes="100vw" priority className="business-hero-photo absolute inset-0 -z-10 size-full object-cover opacity-70" />
        ) : (
          <span className="business-hero-tint absolute inset-0 -z-10 bg-gradient-to-br from-pandan-700 via-gula-800 to-gula-950" aria-hidden />
        )}
        <span className="absolute inset-0 -z-10 bg-gradient-to-t from-gula-950 via-gula-950/70 to-gula-950/10" aria-hidden />
        <div className="site-container flex min-h-80 flex-col justify-end gap-4 pt-6 pb-8 sm:min-h-96">
          <Link href="/business" className="back-link inline-flex items-center gap-1 self-start rounded-full bg-black/35 px-3 py-1.5 text-sm font-semibold backdrop-blur hover:bg-black/50">
            <ArrowLeft className="size-4" aria-hidden />
            {tc(t("Business in Melaka"))}
          </Link>
          <div className="mt-auto flex flex-col gap-4 sm:flex-row sm:items-end">
            {business.logo ? (
              <MediaImage media={business.logo} sizes="96px" className="business-logo size-20 shrink-0 rounded-2xl border-4 border-white bg-white object-cover shadow-xl sm:size-24" />
            ) : (
              <span className="business-logo inline-flex size-20 shrink-0 items-center justify-center rounded-2xl border-4 border-white bg-marigold-400 font-display text-4xl font-black text-gula-900 shadow-xl sm:size-24">
                {business.name.slice(0, 1).toUpperCase()}
              </span>
            )}
            <div className="flex min-w-0 flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <SectorChip sector={business.sector} />
                {business.is_claimed ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-pandan-600 px-2.5 py-1 text-xs font-bold text-white">
                    <BadgeCheck className="size-3.5" aria-hidden />
                    {tc(t("Run by the owner"))}
                  </span>
                ) : null}
                {business.is_supporter ? <SupporterBadge /> : null}
              </div>
              <h1 className="business-name font-display text-4xl leading-none font-black text-balance drop-shadow sm:text-5xl">{business.name}</h1>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold text-coconut/90">
                <a href="#reputation" className="inline-flex items-center gap-1.5 hover:underline">
                  {business.rating_count ? <Stars value={business.rating_avg} size="sm" /> : null}
                  {ratingText(t, business.rating_avg, business.rating_count)}
                </a>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-4" aria-hidden />
                  {business.locations.length > 1 ? plural(t, business.locations.length, "{count} branch", "{count} branches") : (areas[0] ?? "Melaka")}
                </span>
                {since ? (
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="size-4" aria-hidden />
                    {t("On Cendol Satay since {year}", { year: since })}
                  </span>
                ) : null}
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* what readers most often want to do next */}
      <div className="site-container -mt-6 flex flex-col gap-3">
        <QuickActions business={business} hasLead={hasLead} placePath={placePath} t={t} tc={tc} />
      </div>

      <div className="site-container grid gap-10 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="business-main flex min-w-0 flex-col gap-10">
          <section className="business-about flex flex-col gap-3" aria-labelledby="about-title">
            <SectionHeading id="about-title">{tc(t("About {name}", { name: business.name }))}</SectionHeading>
            {business.description ? (
              <p className="business-description text-lg leading-relaxed whitespace-pre-line text-santan-800 first-letter:float-left first-letter:mr-2 first-letter:font-display first-letter:text-5xl first-letter:leading-none first-letter:font-black first-letter:text-pandan-700 dark:text-santan-100 dark:first-letter:text-marigold-400">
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
            <SectionHeading id="branches-title" action={<Link href={placePath} className={`text-sm font-bold ${tone.text} hover:underline`}>{tc(t("Opening hours and map"))}</Link>}>
              {business.locations.length > 1 ? tc(t("{count} branches", { count: business.locations.length })) : tc(t("Where to find them"))}
            </SectionHeading>
            <ul className="grid gap-3 sm:grid-cols-2">
              {business.locations.map((l) => (
                <li key={l.id}>
                  <BranchCard location={l} business={business} placePath={placePath} t={t} tc={tc} />
                </li>
              ))}
            </ul>
          </section>

          <section id="reputation" className="business-reputation flex scroll-mt-20 flex-col gap-3" aria-labelledby="reputation-title">
            <SectionHeading
              id="reputation-title"
              action={
                business.rating_count ? (
                  <Link href={`${placePath}/reviews`} className={`text-sm font-bold ${tone.text} hover:underline`}>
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
                {business.reviews.map((review) => (
                  <ReviewItem key={review.id} review={review} slug={business.slug} />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-start gap-3 rounded-card bg-santan-100 p-5 dark:bg-santan-900">
                <p className="text-santan-700 dark:text-santan-200">{t("No reviews yet. Been there? Be the first to say how it was.")}</p>
                <Link href={`${placePath}/write-review`} className="inline-flex h-10 items-center rounded-full bg-gula-900 px-4 text-sm font-bold text-coconut hover:bg-gula-800 dark:bg-marigold-400 dark:text-gula-900">
                  {tc(t("Write a review"))}
                </Link>
              </div>
            )}
            <p className="text-xs text-santan-500">{t("Every review here comes with proof of a visit: a receipt checked by our team or a check-in at the place.")}</p>
          </section>

          {business.events?.length ? <WhatsOnStrip events={business.events} id="business-events" narrow title={tc(t("Coming up at {name}", { name: business.name }))} /> : null}

          <PlaceStories stories={business.stories} />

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
        </div>

        <aside className="business-side flex flex-col gap-6 lg:sticky lg:top-20 lg:self-start">
          {hasLead ? (
            <div className="hidden flex-col lg:flex">
              <ProfileButton place={business} t={t} tc={tc} />
            </div>
          ) : null}
          <Contacts place={business} t={t} tc={tc} />
          {main ? (
            <section className="business-map flex flex-col gap-3 rounded-card border border-santan-200 p-4 dark:border-santan-800" aria-labelledby="map-title">
              <h2 id="map-title" className="font-display text-lg font-black">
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
              <Link href={placePath} className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-santan-300 text-sm font-bold hover:bg-santan-100 dark:border-santan-700 dark:hover:bg-santan-800">
                <MapPin className="size-4" aria-hidden />
                {tc(t("See the place page"))}
              </Link>
            </section>
          ) : null}
          {!business.is_claimed ? (
            <Link href={`${placePath}/claim`} className="business-claim flex items-center gap-3 rounded-card bg-marigold-100 p-4 hover:bg-marigold-200 dark:bg-gula-900 dark:hover:bg-gula-800">
              <Store className="size-6 shrink-0 text-gula-900 dark:text-marigold-400" aria-hidden />
              <span className="flex flex-col">
                <span className="font-display font-black text-gula-900 dark:text-coconut">{tc(t("Is this your business?"))}</span>
                <span className="text-sm text-santan-700 dark:text-santan-300">{t("Claim it free to update details, reply to reviews and post offers.")}</span>
              </span>
            </Link>
          ) : null}
          <ShareButtons title={business.name} path={localePath(lang, businessHref(business.slug))} />
        </aside>
      </div>

      {business.related.length ? (
        <section className="business-related site-container flex flex-col gap-4" aria-labelledby="related-title">
          <SectionHeading id="related-title" action={business.sector ? <Link href={`/business/directory?sector=${business.sector.slug}`} className={`text-sm font-bold ${tone.text} hover:underline`}>{tc(t("See all"))}</Link> : null}>
            {business.sector ? tc(t("More {sector} businesses", { sector: business.sector.name.toLowerCase() })) : tc(t("More businesses"))}
          </SectionHeading>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {business.related.map((card) => (
              <li key={card.id}>
                <BusinessCardItem card={card} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  );
}

function SectionHeading({ id, children, action }: { id: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-3 border-b-2 border-gula-900 pb-1 dark:border-santan-200">
      <h2 id={id} className="font-display text-2xl font-black">
        {children}
      </h2>
      {action}
    </div>
  );
}

/** Website, WhatsApp, call and directions in one row; it wraps on phones. */
function QuickActions({ business, hasLead, placePath, t, tc }: { business: BusinessProfile; hasLead: boolean; placePath: string; t: Translate; tc: (text: string) => string }) {
  const main = business.locations[0];
  const c = business.contacts;
  const chip =
    "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-santan-300 bg-white px-4 text-sm font-bold shadow-sm hover:bg-santan-100 dark:border-santan-700 dark:bg-santan-900 dark:hover:bg-santan-800";
  return (
    <div className="business-quick-actions flex flex-wrap items-center gap-2 rounded-card border border-santan-200 bg-santan-50 p-3 shadow-lg dark:border-santan-800 dark:bg-santan-950">
      {hasLead ? (
        <div className="w-full sm:w-auto lg:hidden">
          <ProfileButton place={business} t={t} tc={tc} />
        </div>
      ) : null}
      {c.whatsapp ? (
        <ContactLink slug={business.slug} href={whatsappUrl(c.whatsapp)} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full bg-[#1f9d55] px-4 text-sm font-bold text-white hover:bg-[#188046]">
          <MessageCircle className="size-4" aria-hidden />
          WhatsApp
        </ContactLink>
      ) : null}
      {c.phone ? (
        <ContactLink slug={business.slug} href={telUrl(c.phone)} className={chip}>
          <Phone className="size-4" aria-hidden />
          {tc(t("Call"))}
        </ContactLink>
      ) : null}
      {main ? (
        <ContactLink slug={business.slug} href={directionsUrl(main.latitude, main.longitude)} target="_blank" rel="noreferrer" className={chip}>
          <Navigation className="size-4" aria-hidden />
          {tc(t("Directions"))}
        </ContactLink>
      ) : null}
      {main ? (
        <span className="ml-auto hidden text-sm sm:inline">
          <OpenNowLine open={main.open_now} label={main.hours_today} />
        </span>
      ) : null}
      <Link href={`${placePath}/write-review`} className={chip}>
        {tc(t("Write a review"))}
      </Link>
    </div>
  );
}

function BranchCard({ location, business, placePath, t, tc }: { location: PlaceLocation; business: BusinessProfile; placePath: string; t: Translate; tc: (text: string) => string }) {
  return (
    <div className="business-branch flex h-full flex-col gap-2 rounded-card border border-santan-200 bg-white p-4 dark:border-santan-800 dark:bg-santan-900">
      <h3 className="font-display text-lg leading-tight font-extrabold">{location.label ?? location.area?.name ?? business.name}</h3>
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
        <Link href={placePath} className="inline-flex h-9 items-center gap-1 rounded-full border border-santan-300 px-3 text-sm font-semibold hover:bg-santan-100 dark:border-santan-700 dark:hover:bg-santan-800">
          {tc(t("Hours and reviews"))}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </div>
  );
}

function BusinessSkeleton() {
  return (
    <div className="business-profile flex flex-col gap-6" aria-busy>
      <div className="h-80 animate-pulse bg-santan-200 dark:bg-santan-800" />
      <div className="site-container flex flex-col gap-4">
        <div className="h-14 animate-pulse rounded-card bg-santan-100 dark:bg-santan-900" />
        <div className="h-40 animate-pulse rounded-card bg-santan-100 dark:bg-santan-900" />
      </div>
    </div>
  );
}
