import { AddToCalendar, Countdown, EventCtaButton, EventViewCounter } from "@/components/events/event-actions";
import { DateBlock, DeadlineNote, EventPostCard, KindChip, SoonBadge } from "@/components/events/event-cards";
import { MediaImage } from "@/components/news/media-image";
import { RichText } from "@/components/news/rich-text";
import { ShareButtons } from "@/components/news/share-buttons";
import Link from "@/components/site/link";
import { alternatesFor, localePath } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import type { Translate } from "@/i18n/translate";
import { eventDateText, eventHref, eventsAddress, priceText, whereText } from "@/lib/event-links";
import { getEvent } from "@/lib/events";
import { businessHref, directionsUrl } from "@/lib/place-links";
import { SITE_URL } from "@/lib/site-info";
import type { RouteParams } from "@/types/routes";
import type { EventDetail } from "@cendol/api-client";
import { MapView } from "@cendol/map";
import { ArrowLeft, ArrowRight, BadgeCheck, CalendarDays, MapPin, Navigation, Ticket } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

type Props = { params: RouteParams<"slug"> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [event, t, tc, lang] = await Promise.all([getEvent(slug), getServerT(), getServerTitleCase(), getLang()]);
  if (!event || event === "not-found") return { title: tc(t("Event not found")) };
  const description = (event.excerpt ?? [eventDateText(lang, event), event.venue_name].filter(Boolean).join(" · ")).slice(0, 160);
  return {
    title: event.title,
    description,
    alternates: alternatesFor(lang, eventHref(event.slug)),
    openGraph: { type: "article", title: event.title, description, images: event.cover?.large ? [{ url: event.cover.large, alt: event.cover.alt }] : undefined },
  };
}

export default function EventPage({ params }: Props) {
  return (
    <Suspense fallback={<div className="h-[32rem] animate-pulse bg-santan-200 dark:bg-santan-800" aria-busy />}>
      <EventContent params={params} />
    </Suspense>
  );
}

async function EventContent({ params }: Props) {
  const { slug } = await params;
  const [event, t, tc, lang] = await Promise.all([getEvent(slug), getServerT(), getServerTitleCase(), getLang()]);
  if (event === "not-found") notFound();
  if (!event) {
    return (
      <div className="site-container py-16">
        <h1 className="page-heading">{tc(t("This event is taking a moment"))}</h1>
        <p className="page-lead mt-2">{t("We couldn't load it. Please refresh in a minute.")}</p>
      </div>
    );
  }

  const path = localePath(lang, eventHref(event.slug));
  const where = whereText(event);
  const structured = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.title,
    description: event.excerpt ?? undefined,
    startDate: event.starts_at ?? undefined,
    endDate: event.ends_at ?? undefined,
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    image: event.cover?.large ? [event.cover.large] : undefined,
    location: where ? { "@type": "Place", name: event.venue_name ?? where, address: { "@type": "PostalAddress", streetAddress: event.address ?? undefined, addressLocality: event.area?.name, addressRegion: "Melaka", addressCountry: "MY" } } : undefined,
    organizer: event.organiser ? { "@type": "Organization", name: event.organiser.name, url: event.organiser.business_slug ? `${SITE_URL}${localePath(lang, businessHref(event.organiser.business_slug))}` : undefined } : undefined,
    isAccessibleForFree: event.price_type === "free",
    offers: event.cta?.url ? { "@type": "Offer", url: event.cta.url, availability: "https://schema.org/InStock", price: event.price_type === "free" ? 0 : undefined, priceCurrency: "MYR" } : undefined,
  };

  return (
    <article className="event-post-page flex flex-col gap-10 pb-28 lg:pb-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, "\\u003c") }} />
      <EventViewCounter id={event.id} />

      {/* the cover, big, with the title over it like a magazine opener */}
      <header className="event-cover relative isolate overflow-hidden bg-gula-950 text-coconut">
        {event.cover ? (
          <MediaImage media={event.cover} sizes="100vw" priority className={`absolute inset-0 -z-10 size-full object-cover ${event.is_over ? "grayscale" : ""}`} />
        ) : (
          <span className="absolute inset-0 -z-10 bg-gradient-to-br from-gula-600 via-gula-800 to-pandan-900" aria-hidden />
        )}
        <span className="absolute inset-0 -z-10 bg-gradient-to-t from-gula-950 via-gula-950/55 to-gula-950/10" aria-hidden />
        <div className="site-container flex min-h-[26rem] flex-col justify-between gap-6 py-6 sm:min-h-[32rem] sm:py-8">
          <Link href="/events" className="back-link inline-flex items-center gap-1 self-start rounded-full bg-black/35 px-3 py-1.5 text-sm font-semibold backdrop-blur hover:bg-black/50">
            <ArrowLeft className="size-4" aria-hidden />
            {tc(t("What's on in Melaka"))}
          </Link>
          <div className="flex max-w-3xl flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <KindChip kind={event.kind} />
              {event.is_over ? (
                <span className="rounded-full bg-santan-700 px-2.5 py-1 text-xs font-black text-white">{t("This event has ended")}</span>
              ) : (
                <SoonBadge event={event} />
              )}
            </div>
            <h1 className="font-display text-4xl leading-[1.05] font-black text-balance drop-shadow-lg sm:text-6xl">{event.title}</h1>
            {event.excerpt ? <p className="text-lg text-coconut/90 sm:text-xl">{event.excerpt}</p> : null}
            <div className="flex flex-wrap items-center gap-4">
              <DateBlock iso={event.starts_at} kind={event.kind} />
              <div className="flex flex-col gap-1 text-sm font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="size-4" aria-hidden />
                  {eventDateText(lang, event)}
                </span>
                {where ? (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="size-4" aria-hidden />
                    {where}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="site-container grid gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="event-story flex min-w-0 flex-col gap-8">
          {event.organiser ? <OrganiserByline event={event} t={t} tc={tc} /> : null}

          {event.body ? (
            <div className="event-body">
              <RichText doc={event.body} lang={lang} />
            </div>
          ) : null}

          {event.latitude !== null && event.longitude !== null ? (
            <section className="event-where flex flex-col gap-3" aria-labelledby="event-where-title">
              <h2 id="event-where-title" className="border-b-2 border-gula-900 pb-1 font-display text-2xl font-black dark:border-santan-200">
                {tc(t("Getting there"))}
              </h2>
              <MapView
                loadingLabel={t("Loading map…")}
                label={t("Map showing {name}", { name: event.venue_name ?? event.title })}
                pins={[{ id: event.id, latitude: event.latitude, longitude: event.longitude, label: event.venue_name ?? event.title, tone: "gula" }]}
                center={{ latitude: event.latitude, longitude: event.longitude }}
                zoom={15}
                className="h-64 rounded-card"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-santan-700 dark:text-santan-200">{[event.venue_name, event.address].filter(Boolean).join(", ")}</p>
                <a href={directionsUrl(event.latitude, event.longitude)} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-full bg-pandan-700 px-4 text-sm font-bold text-white hover:bg-pandan-800">
                  <Navigation className="size-4" aria-hidden />
                  {tc(t("Directions"))}
                </a>
              </div>
            </section>
          ) : null}

          <ShareButtons title={event.title} path={path} />
        </div>

        {/* the ticket stub: everything needed to decide, and the button, kept in view on big screens */}
        <aside className="event-ticket order-first flex flex-col gap-5 lg:sticky lg:top-20 lg:order-none lg:self-start">
          <div className="relative flex flex-col gap-5 overflow-hidden rounded-3xl border-2 border-gula-900 bg-white p-5 shadow-[6px_6px_0_0_var(--color-gula-900)] dark:border-santan-200 dark:bg-santan-900 dark:shadow-[6px_6px_0_0_var(--color-santan-200)]">
            <dl className="flex flex-col gap-3">
              <Fact icon={<CalendarDays className="size-5" aria-hidden />} label={t("When")}>
                {eventDateText(lang, event)}
                {event.schedule_note ? <span className="block text-sm font-normal text-santan-600 dark:text-santan-300">{event.schedule_note}</span> : null}
              </Fact>
              {where ? (
                <Fact icon={<MapPin className="size-5" aria-hidden />} label={t("Where")}>
                  {where}
                  {event.address ? <span className="block text-sm font-normal text-santan-600 dark:text-santan-300">{event.address}</span> : null}
                </Fact>
              ) : null}
              <Fact icon={<Ticket className="size-5" aria-hidden />} label={t("Entry")}>
                {priceText(t, event.price_type, event.price_text)}
              </Fact>
            </dl>
            {!event.is_over ? <DeadlineNote iso={event.deadline_at} /> : null}
            {!event.is_over && event.starts_at ? <Countdown startsAt={event.starts_at} /> : null}
            {event.cta ? (
              <div className="hidden lg:flex lg:flex-col">
                <EventCtaButton id={event.id} cta={event.cta} />
                {event.cta.kind === "link" ? <p className="mt-2 text-center text-xs text-santan-500">{t("You'll go to the organiser's own page to finish.")}</p> : null}
              </div>
            ) : event.is_over ? (
              <Link href="/events" className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-gula-900 font-bold text-coconut dark:bg-coconut dark:text-gula-900">
                {tc(t("Find something else on"))}
                <ArrowRight className="size-5" aria-hidden />
              </Link>
            ) : null}
            {!event.is_over ? <AddToCalendar event={event} pageUrl={`${SITE_URL}${path}`} /> : null}
          </div>
          {event.more_from_organiser && event.organiser?.business_slug ? (
            <Link href={businessHref(event.organiser.business_slug)} className="inline-flex items-center gap-1 self-center text-sm font-bold text-pandan-700 hover:underline dark:text-pandan-300">
              {t(event.more_from_organiser === 1 ? "{count} more event by {name}" : "{count} more events by {name}", { count: event.more_from_organiser, name: event.organiser.name })}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          ) : null}
        </aside>
      </div>

      {event.related.length ? (
        <section className="event-related site-container flex flex-col gap-5" aria-labelledby="event-related-title">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-gula-900 pb-1 dark:border-santan-200">
            <h2 id="event-related-title" className="font-display text-2xl font-black">
              {tc(t("You might also like"))}
            </h2>
            <Link href={eventsAddress({})} className="text-sm font-bold text-pandan-700 hover:underline dark:text-pandan-300">
              {tc(t("All events"))}
            </Link>
          </div>
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {event.related.map((e) => (
              <li key={e.id}>
                <EventPostCard event={e} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* phones: the button stays at the bottom of the screen, above the app bar */}
      {event.cta ? (
        <div className="event-cta-bar fixed inset-x-0 bottom-16 z-30 border-t border-santan-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden dark:border-santan-800 dark:bg-santan-950/95">
          <div className="mx-auto flex max-w-xl items-center gap-3">
            <div className="flex min-w-0 flex-1 flex-col text-sm">
              <span className="truncate font-bold">{eventDateText(lang, event, false)}</span>
              <span className="truncate text-santan-600 dark:text-santan-300">{priceText(t, event.price_type, event.price_text)}</span>
            </div>
            <EventCtaButton id={event.id} cta={event.cta} size="md" className="shrink-0" />
          </div>
        </div>
      ) : null}
    </article>
  );
}

function Fact({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-marigold-100 text-gula-800 dark:bg-gula-900 dark:text-marigold-300">{icon}</span>
      <div className="min-w-0">
        <dt className="text-xs font-black tracking-widest text-santan-500 uppercase">{label}</dt>
        <dd className="font-bold">{children}</dd>
      </div>
    </div>
  );
}

function OrganiserByline({ event, t, tc }: { event: EventDetail; t: Translate; tc: (s: string) => string }) {
  const o = event.organiser!;
  const inner = (
    <>
      {o.logo ? (
        <MediaImage media={o.logo} sizes="48px" className="size-12 shrink-0 rounded-full border-2 border-white object-cover shadow" />
      ) : (
        <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-marigold-400 font-display text-xl font-black text-gula-900">{o.name.slice(0, 1).toUpperCase()}</span>
      )}
      <span className="flex min-w-0 flex-col">
        <span className="text-xs font-black tracking-widest text-santan-500 uppercase">{t("Organised by")}</span>
        <span className="inline-flex items-center gap-1 truncate font-display text-lg font-black">
          {o.name}
          {o.is_claimed ? <BadgeCheck className="size-4 shrink-0 text-pandan-600" aria-label={t("Run by the owner")} /> : null}
        </span>
      </span>
      {o.business_slug ? (
        <span className="ml-auto hidden items-center gap-1 text-sm font-bold text-pandan-700 sm:inline-flex dark:text-pandan-300">
          {tc(t("See their page"))}
          <ArrowRight className="size-4" aria-hidden />
        </span>
      ) : null}
    </>
  );
  const cls = "event-organiser-card flex items-center gap-3 rounded-card border border-santan-200 p-3 dark:border-santan-800";
  return o.business_slug ? (
    <Link href={businessHref(o.business_slug)} className={`${cls} hover:bg-santan-100 dark:hover:bg-santan-900`}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

