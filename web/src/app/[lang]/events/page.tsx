import { EventHero, EventPostCard, EventRow } from "@/components/events/event-cards";
import { EventDays } from "@/components/events/event-days";
import { ScrollEffect } from "@/components/motion/scroll-effect";
import Link from "@/components/site/link";
import { alternatesFor, localePath } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import { plural } from "@/i18n/translate";
import { eventsAddress, KIND_TONE, kindLabel, monthHeading } from "@/lib/event-links";
import { getEventFront, getEvents } from "@/lib/events";
import type { EventCard } from "@cendol/api-client";
import { ArrowRight, CalendarClock, History, Megaphone, Newspaper, Search } from "lucide-react";
import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";

export async function generateMetadata(): Promise<Metadata> {
  const [t, tc, lang] = await Promise.all([getServerT(), getServerTitleCase(), getLang()]);
  return {
    title: tc(t("What's on in Melaka")),
    description: t("Festivals, night markets, music, workshops and community events around Melaka, with how to join, book or get tickets."),
    alternates: alternatesFor(lang, "/events"),
  };
}

/** The Events page, made like a magazine: one big pick, what's closing soon, this weekend, then month by month. */
export default async function EventsPage() {
  const [t, tc, lang] = await Promise.all([getServerT(), getServerTitleCase(), getLang()]);
  return (
    <div className="events-page flex flex-col gap-10 pb-6">
      <header className="events-masthead relative isolate overflow-hidden bg-gula-900 text-coconut">
        <span className="absolute -top-24 -right-16 -z-10 size-72 rounded-full bg-marigold-400/30 blur-3xl" aria-hidden />
        <span className="absolute -bottom-32 -left-10 -z-10 size-80 rounded-full bg-pandan-500/30 blur-3xl" aria-hidden />
        <div className="site-container flex flex-col gap-5 py-10 sm:py-14">
          <p className="inline-flex items-center gap-2 self-start rounded-full bg-white/10 px-3 py-1 text-xs font-black tracking-widest text-marigold-300 uppercase">
            <CalendarClock className="size-4" aria-hidden />
            {t("Events")}
          </p>
          <h1 className="max-w-3xl headline text-4xl sm:text-6xl">{tc(t("What's on in Melaka"))}</h1>
          <p className="max-w-2xl text-lg text-coconut/85">{t("Festivals, night markets, music, classes and good causes. Pick one, then join, book or get tickets straight from the organiser.")}</p>
          <form action={localePath(lang, "/events/all")} role="search" className="flex max-w-xl gap-2">
            <label className="relative flex-1">
              <span className="sr-only">{t("Search events")}</span>
              <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-santan-500" aria-hidden />
              <input name="q" type="search" placeholder={t("Search events")} className="h-12 w-full rounded-full border-0 bg-white pr-4 pl-10 text-gula-900 shadow-lg" />
            </label>
            <button type="submit" className="h-12 rounded-full bg-marigold-400 px-5 font-black text-gula-900 hover:bg-marigold-300">
              {tc(t("Search"))}
            </button>
          </form>
        </div>
      </header>

      <Suspense fallback={<FrontSkeleton />}>
        <Front />
      </Suspense>
    </div>
  );
}

async function Front() {
  const [front, upcoming, t, tc, lang] = await Promise.all([getEventFront(), getEvents({ when: "upcoming", perPage: 24 }), getServerT(), getServerTitleCase(), getLang()]);
  if (!front || !upcoming) {
    return <p className="site-container rounded-card bg-santan-100 p-6 text-center dark:bg-santan-900">{t("Events are taking a moment. Please refresh in a minute.")}</p>;
  }
  const [lead, ...sideFeatured] = front.featured;
  const shownIds = new Set([...front.featured, ...front.weekend].map((e) => e.id));
  const later = upcoming.data.filter((e) => !shownIds.has(e.id));
  const months = groupByMonth(lang, later);

  return (
    <div className="site-container flex flex-col gap-12">
      {front.kinds.length ? (
        <nav className="events-kinds -mt-4 flex flex-wrap gap-2" aria-label={t("Kinds of events")}>
          <Link href="/events/all" className="inline-flex h-10 items-center gap-2 rounded-full bg-gula-900 px-4 text-sm font-bold text-coconut dark:bg-coconut dark:text-gula-900">
            {tc(t("All"))}
            <span className="tabular-nums opacity-70">{front.upcoming_total}</span>
          </Link>
          {front.kinds.map((k) => (
            <Link key={k.kind} href={eventsAddress({ kind: k.kind })} className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-bold transition hover:-translate-y-0.5 ${KIND_TONE[k.kind].chip}`}>
              {kindLabel(t, k.kind)}
              <span className="tabular-nums opacity-70">{k.count}</span>
            </Link>
          ))}
        </nav>
      ) : null}

      {front.upcoming_total ? (
        <section className="events-days -mt-4 rounded-card border border-santan-200 bg-white p-3 sm:p-4 dark:border-santan-800 dark:bg-santan-900" aria-label={t("The next seven days")}>
          <EventDays days={front.days ?? []} />
        </section>
      ) : null}

      {!front.upcoming_total ? (
        <div className="flex flex-col items-center gap-3 rounded-3xl bg-santan-100 p-10 text-center dark:bg-santan-900">
          <p className="headline text-2xl">{tc(t("Nothing on the calendar yet"))}</p>
          <p className="max-w-md text-santan-600 dark:text-santan-300">{t("New events are added every week. Look again soon, or see what happened before.")}</p>
          <Link href={eventsAddress({ when: "past" })} className="font-bold text-pandan-700 hover:underline dark:text-pandan-300">
            {tc(t("Past events"))}
          </Link>
        </div>
      ) : null}

      {lead ? (
        <section className="events-featured grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]" aria-label={t("Featured events")}>
          <EventHero event={lead} />
          {sideFeatured.length ? (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
              {sideFeatured.slice(0, 2).map((e) => (
                <li key={e.id}>
                  <EventPostCard event={e} />
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {front.closing_soon.some((e) => e.id !== lead?.id) ? (
        <Section
          id="closing"
          kicker={t("Don't miss out")}
          title={tc(t("Sign-ups closing soon"))}
          tone="bg-gula-50 dark:bg-gula-950/40"
        >
          <CardGrid events={front.closing_soon.filter((e) => e.id !== lead?.id)} />
        </Section>
      ) : null}

      {front.weekend.length ? (
        <Section id="weekend" kicker={t("Plans sorted")} title={tc(t("This weekend"))} more={<MoreLink href={eventsAddress({ when: "weekend" })} label={tc(t("All this weekend"))} />}>
          <CardGrid events={front.weekend} />
        </Section>
      ) : null}

      {months.length ? (
        <Section id="upcoming" kicker={t("Mark your calendar")} title={tc(t("Coming up"))} more={<MoreLink href="/events/all" label={tc(t("All events"))} />}>
          <div className="flex flex-col gap-8">
            {months.map(([month, list]) => (
              <div key={month} className="grid gap-3 md:grid-cols-[10rem_minmax(0,1fr)]">
                <h3 className="headline text-2xl text-gula-700 md:sticky md:top-20 md:self-start dark:text-marigold-400">{month}</h3>
                <ul className="flex flex-col divide-y divide-santan-200 rounded-card border border-santan-200 bg-santan-50 dark:divide-santan-800 dark:border-santan-800 dark:bg-santan-950">
                  {list.map((e) => (
                    <li key={e.id}>
                      <EventRow event={e} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Section>
      ) : null}

      <section className="events-organisers flex flex-col items-start gap-4 rounded-3xl bg-marigold-100 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8 dark:bg-gula-900">
        <div className="flex items-start gap-4">
          <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gula-600 text-white">
            <Megaphone className="size-6" aria-hidden />
          </span>
          <div>
            <h2 className="headline text-2xl">{tc(t("Running an event?"))}</h2>
            <p className="text-santan-700 dark:text-santan-300">{t("Businesses on Cendol Satay can send in their events for free. We check them and put them in front of Melaka.")}</p>
          </div>
        </div>
        <Link href="/my-business" className="inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-gula-900 px-6 font-bold text-coconut hover:bg-gula-800 dark:bg-marigold-400 dark:text-gula-900">
          {tc(t("Send in an event"))}
          <ArrowRight className="size-5" aria-hidden />
        </Link>
      </section>

      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
      <Link href="/news/events" className="inline-flex items-center gap-2 text-sm font-bold text-santan-600 hover:underline dark:text-santan-300">
        <Newspaper className="size-4" aria-hidden />
        {tc(t("Event news and reports"))}
      </Link>
      <Link href={eventsAddress({ when: "past" })} className="inline-flex items-center gap-2 text-sm font-bold text-santan-600 hover:underline dark:text-santan-300">
        <History className="size-4" aria-hidden />
        {tc(t("Look back at past events"))}
        <span className="sr-only">{plural(t, front.upcoming_total, "{count} event coming up", "{count} events coming up")}</span>
      </Link>
      </div>
    </div>
  );
}

function groupByMonth(lang: string, events: EventCard[]): [string, EventCard[]][] {
  const groups = new Map<string, EventCard[]>();
  for (const e of events) {
    const key = e.starts_at ? monthHeading(lang, e.starts_at) : "—";
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  return [...groups.entries()];
}

function Section({ id, kicker, title, more, tone, children }: { id: string; kicker: string; title: string; more?: ReactNode; tone?: string; children: ReactNode }) {
  return (
    <section className={`events-section flex flex-col gap-5 ${tone ? `${tone} -mx-4 rounded-3xl px-4 py-6 sm:mx-0 sm:p-6` : ""}`} aria-labelledby={`events-${id}`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-black tracking-widest text-gula-600 uppercase dark:text-marigold-400">{kicker}</p>
          <h2 id={`events-${id}`} className="headline text-3xl">
            {title}
          </h2>
        </div>
        {more}
      </div>
      {children}
    </section>
  );
}

function MoreLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-sm font-bold text-pandan-700 hover:underline dark:text-pandan-300">
      {label}
      <ArrowRight className="size-4" aria-hidden />
    </Link>
  );
}

function CardGrid({ events }: { events: EventCard[] }) {
  return (
    <ScrollEffect effect="rise">
      <ul className="rise-list grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {events.map((e) => (
          <li key={e.id}>
            <EventPostCard event={e} />
          </li>
        ))}
      </ul>
    </ScrollEffect>
  );
}

function FrontSkeleton() {
  return (
    <div className="site-container flex flex-col gap-6" aria-busy>
      <div className="h-[26rem] animate-pulse rounded-3xl bg-santan-200 dark:bg-santan-800" />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-80 animate-pulse rounded-card bg-santan-100 dark:bg-santan-900" />
        ))}
      </div>
    </div>
  );
}
