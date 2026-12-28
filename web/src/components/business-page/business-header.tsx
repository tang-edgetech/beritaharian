import { MediaImage } from "@/components/news/media-image";
import { SectorChip, Stars, SupporterBadge, OpenNowLine } from "@/components/places/place-bits";
import { ContactLink, PlaceViewCounter } from "@/components/places/place-tracker";
import { FlashMessage } from "@/components/site/flash-message";
import Link from "@/components/site/link";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import { plural } from "@/i18n/translate";
import { businessHref, categoryHref, directionsUrl, ratingText, telUrl, whatsappUrl } from "@/lib/place-links";
import type { BusinessProfile } from "@cendol/api-client";
import { ArrowLeft, BadgeCheck, CalendarDays, MapPin, MessageCircle, Navigation, PenLine, Phone } from "lucide-react";
import { BusinessTabs } from "./business-tabs";
import { loadBusiness } from "./load-business";

/** The top of every page of a business: its picture and name, the contact buttons (they stay in view) and the tabs. */
export async function BusinessHeader({ params }: { params: Promise<{ slug: string }> }) {
  const [business, t, tc] = await Promise.all([loadBusiness(params), getServerT(), getServerTitleCase()]);
  if (!business) {
    return (
      <div className="site-container py-16">
        <h1 className="headline text-4xl text-gula-900 sm:text-5xl dark:text-coconut">{tc(t("This business is taking a moment"))}</h1>
        <p className="page-lead mt-2">{t("We couldn't load it. Please refresh in a minute.")}</p>
      </div>
    );
  }
  const areas = [...new Set(business.locations.map((l) => l.area?.name).filter(Boolean))] as string[];
  const cover = business.photos[0] ?? business.community_photos?.[0] ?? null;
  const since = business.created_at ? new Date(business.created_at).getFullYear() : null;
  // back to where it is listed: its category under Businesses, or Sights under Map
  const back = business.sector ? { href: categoryHref(business.sector), label: business.sector.name } : { href: "/business", label: tc(t("Business in Melaka")) };

  return (
    <>
      <PlaceViewCounter slug={business.slug} />
      <header className="business-hero relative isolate overflow-hidden bg-gula-900 text-coconut">
        {cover ? (
          <MediaImage media={cover} sizes="100vw" priority className="business-hero-photo absolute inset-0 -z-10 size-full object-cover opacity-70" />
        ) : (
          <span className="business-hero-tint absolute inset-0 -z-10 bg-gradient-to-br from-pandan-700 via-gula-800 to-gula-950" aria-hidden />
        )}
        <span className="absolute inset-0 -z-10 bg-gradient-to-t from-gula-950 via-gula-950/70 to-gula-950/10" aria-hidden />
        <div className="site-container flex min-h-72 flex-col justify-end gap-4 pt-6 pb-12 sm:min-h-80">
          <Link href={back.href} className="back-link inline-flex items-center gap-1 self-start rounded-full bg-black/35 px-3 py-1.5 text-sm font-semibold backdrop-blur hover:bg-black/50">
            <ArrowLeft className="size-4" aria-hidden />
            {back.label}
          </Link>
          <div className="mt-auto flex flex-col gap-4 sm:flex-row sm:items-end">
            {business.logo ? (
              <MediaImage media={business.logo} sizes="96px" className="business-logo size-20 shrink-0 rounded-2xl border-4 border-white bg-white object-cover shadow-xl sm:size-24" />
            ) : (
              <span className="business-logo inline-flex size-20 shrink-0 items-center justify-center rounded-2xl border-4 border-white bg-marigold-400 headline text-4xl text-gula-900 shadow-xl sm:size-24">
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
              <h1 className="business-name headline text-4xl drop-shadow sm:text-6xl">{business.name}</h1>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold text-coconut/90">
                <Link href={businessHref(business.slug, "reviews")} className="inline-flex items-center gap-1.5 hover:underline">
                  {business.rating_count ? <Stars value={business.rating_avg} size="sm" /> : null}
                  {ratingText(t, business.rating_avg, business.rating_count)}
                </Link>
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

      <QuickActions business={business} />
      <div className="site-container flex flex-col gap-4 pt-6">
        <FlashMessage />
        <BusinessTabs
          slug={business.slug}
          name={business.name}
          reviews={business.rating_count}
          branches={business.locations.length}
          news={(business.stories?.length ?? 0) + (business.events?.length ?? 0)}
        />
      </div>
    </>
  );
}

/** WhatsApp, call, directions and review in one row that stays under the site's header while the page scrolls. */
async function QuickActions({ business }: { business: BusinessProfile }) {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  const main = business.locations[0];
  const c = business.contacts;
  const button = "business-action flex h-13 w-full flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-xs font-bold sm:h-11 sm:flex-row sm:gap-2 sm:rounded-full sm:px-5 sm:text-sm";
  const plain = `${button} border border-santan-300 bg-white hover:bg-santan-100 dark:border-santan-700 dark:bg-santan-900 dark:hover:bg-santan-800`;
  return (
    <div className="business-contact-bar site-container sticky top-[4.25rem] z-30 -mt-6 w-full lg:top-[7.25rem]">
      <div className="flex items-center gap-2 rounded-card border border-santan-200 bg-santan-50 p-2 shadow-lg dark:border-santan-800 dark:bg-santan-950">
        <ul className="flex min-w-0 flex-1 gap-2 sm:flex-none">
          {c.phone ? (
            <li className="min-w-0 flex-1">
              <ContactLink slug={business.slug} href={telUrl(c.phone)} className={`${button} bg-gula-900 text-coconut hover:bg-gula-800 dark:bg-marigold-400 dark:text-gula-900`}>
                <Phone className="size-4 shrink-0" aria-hidden />
                {tc(t("Call"))}
              </ContactLink>
            </li>
          ) : null}
          {c.whatsapp ? (
            <li className="min-w-0 flex-1">
              <ContactLink slug={business.slug} href={whatsappUrl(c.whatsapp)} target="_blank" rel="noreferrer" className={`${button} bg-[#188046] text-white hover:bg-[#126336]`}>
                <MessageCircle className="size-4 shrink-0" aria-hidden />
                WhatsApp
              </ContactLink>
            </li>
          ) : null}
          {main ? (
            <li className="min-w-0 flex-1">
              <ContactLink slug={business.slug} href={directionsUrl(main.latitude, main.longitude)} target="_blank" rel="noreferrer" className={plain}>
                <Navigation className="size-4 shrink-0" aria-hidden />
                {tc(t("Directions"))}
              </ContactLink>
            </li>
          ) : null}
          <li className="min-w-0 flex-1">
            <Link href={businessHref(business.slug, "write-review")} className={plain}>
              <PenLine className="size-4 shrink-0" aria-hidden />
              {tc(t("Review"))}
            </Link>
          </li>
        </ul>
        {main ? (
          <span className="mr-2 ml-auto hidden text-sm md:inline">
            <OpenNowLine open={main.open_now} label={main.hours_today} />
          </span>
        ) : null}
      </div>
    </div>
  );
}
