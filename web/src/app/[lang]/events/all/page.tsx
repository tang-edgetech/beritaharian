import { EventPostCard } from "@/components/events/event-cards";
import { EventDays } from "@/components/events/event-days";
import Link from "@/components/site/link";
import { Pager } from "@/components/site/pager";
import { alternatesFor, localePath } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import { plural, type Translate } from "@/i18n/translate";
import { EVENT_KINDS, EVENT_WHENS, eventsAddress, kindLabel, type EventFilters, type EventWhen } from "@/lib/event-links";
import { getEventFront, getEvents } from "@/lib/events";
import { formatDay, melakaDay } from "@/lib/format";
import { getAreas } from "@/lib/news";
import { one, type SearchParams } from "@/types/routes";
import type { EventKind } from "@cendol/api-client";
import { ArrowLeft, Search, SlidersHorizontal, X } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

export async function generateMetadata(): Promise<Metadata> {
  const [t, tc, lang] = await Promise.all([getServerT(), getServerTitleCase(), getLang()]);
  return { title: tc(t("All events")), description: t("Every event in Melaka on Cendol Satay, by date, kind and area."), alternates: alternatesFor(lang, "/events/all") };
}

function filtersOf(search: Record<string, string | string[] | undefined>): EventFilters {
  const when = one(search.when) as EventWhen;
  const kind = one(search.kind) as EventKind;
  const date = one(search.date);
  return {
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) ? date : undefined,
    when: EVENT_WHENS.includes(when) ? when : "upcoming",
    kind: EVENT_KINDS.includes(kind) ? kind : undefined,
    area: one(search.area) || undefined,
    q: one(search.q).slice(0, 80) || undefined,
    page: Math.max(1, Number(one(search.page)) || 1),
  };
}

const whenLabel = (t: Translate, when: EventWhen) => ({ upcoming: t("Coming up"), weekend: t("This weekend"), month: t("This month"), past: t("Past events") })[when];

/** Every event, filtered by when, kind, area and words. Everything lives in the address. */
export default async function AllEventsPage({ searchParams }: { searchParams: SearchParams }) {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  return (
    <div className="events-all site-container flex flex-col gap-6 py-6">
      <Link href="/events" className="back-link inline-flex items-center gap-1 self-start text-sm font-semibold text-santan-600 hover:underline dark:text-santan-300">
        <ArrowLeft className="size-4" aria-hidden />
        {tc(t("What's on in Melaka"))}
      </Link>
      <h1 className="headline text-4xl text-gula-900 sm:text-5xl dark:text-coconut">{tc(t("All events"))}</h1>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-card bg-santan-100 dark:bg-santan-900" aria-busy />}>
        <List searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function List({ searchParams }: { searchParams: SearchParams }) {
  const [search, t, tc, lang] = await Promise.all([searchParams, getServerT(), getServerTitleCase(), getLang()]);
  const filters = filtersOf(search);
  const [result, areas, front] = await Promise.all([getEvents(filters), getAreas(), getEventFront()]);
  const day = filters.date ? formatDay(melakaDay(filters.date), lang) : null;
  const filtered = Boolean(filters.kind || filters.area || filters.q);
  const select = "h-11 w-full rounded-full border border-santan-300 bg-white px-4 text-sm font-semibold dark:border-santan-700 dark:bg-santan-900";

  return (
    <>
      <nav className="events-when flex flex-wrap gap-2" aria-label={t("When")}>
        {EVENT_WHENS.map((when) => (
          <Link
            key={when}
            href={eventsAddress({ ...filters, date: undefined, when, page: 1 })}
            aria-current={!day && filters.when === when ? "page" : undefined}
            className={`inline-flex h-10 items-center rounded-full px-4 text-sm font-bold ${!day && filters.when === when ? "bg-gula-900 text-coconut dark:bg-coconut dark:text-gula-900" : "border border-santan-300 hover:bg-santan-100 dark:border-santan-700 dark:hover:bg-santan-800"}`}
          >
            {tc(whenLabel(t, when))}
          </Link>
        ))}
      </nav>
      {front?.days?.length ? <EventDays days={front.days} chosen={filters.date} filters={filters} /> : null}

      <form action={localePath(lang, "/events/all")} role="search" className="grid gap-2 rounded-card border border-santan-200 bg-santan-100/60 p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(2,minmax(0,1fr))_auto] dark:border-santan-800 dark:bg-santan-900/60">
        {filters.date ? <input type="hidden" name="date" value={filters.date} /> : filters.when !== "upcoming" ? <input type="hidden" name="when" value={filters.when} /> : null}
        <label className="relative sm:col-span-2 lg:col-span-1">
          <span className="sr-only">{t("Search events")}</span>
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-santan-500" aria-hidden />
          <input name="q" type="search" defaultValue={filters.q} placeholder={t("Search events")} className={`${select} pl-10 font-normal`} />
        </label>
        <label>
          <span className="sr-only">{t("Kind")}</span>
          <select name="kind" defaultValue={filters.kind ?? ""} className={select}>
            <option value="">{t("Every kind")}</option>
            {EVENT_KINDS.map((k) => (
              <option key={k} value={k}>
                {kindLabel(t, k)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">{t("Area")}</span>
          <select name="area" defaultValue={filters.area ?? ""} className={select}>
            <option value="">{t("All of Melaka")}</option>
            {areas.map((group) => (
              <optgroup key={group.slug} label={group.name}>
                <option value={group.slug}>{t("All of {area}", { area: group.name })}</option>
                {group.children.map((a) => (
                  <option key={a.slug} value={a.slug}>
                    {a.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <button type="submit" className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-gula-900 px-5 text-sm font-bold text-coconut hover:bg-gula-800 dark:bg-marigold-400 dark:text-gula-900">
          <SlidersHorizontal className="size-4" aria-hidden />
          {tc(t("Show"))}
        </button>
      </form>

      {!result ? (
        <p className="rounded-card bg-santan-100 p-6 text-center dark:bg-santan-900">{t("Events are taking a moment. Please refresh in a minute.")}</p>
      ) : (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-santan-600 dark:text-santan-300">{plural(t, result.meta.total, "{count} event", "{count} events")}{day ? ` · ${day}` : ""}</p>
            {filtered ? (
              <Link href={eventsAddress({ date: filters.date, when: filters.when })} className="inline-flex items-center gap-1 text-sm font-bold text-pandan-700 hover:underline dark:text-pandan-300">
                <X className="size-4" aria-hidden />
                {tc(t("Clear filters"))}
              </Link>
            ) : null}
          </div>
          {result.data.length ? (
            <ul className={`grid gap-5 sm:grid-cols-2 lg:grid-cols-3 ${!day && filters.when === "past" ? "opacity-90 grayscale-[30%]" : ""}`}>
              {result.data.map((e) => (
                <li key={e.id}>
                  <EventPostCard event={e} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-center gap-2 rounded-card bg-santan-100 p-8 text-center dark:bg-santan-900">
              <p className="headline text-xl">{tc(t("No events found"))}</p>
              <p className="text-santan-600 dark:text-santan-300">{day ? t("Nothing is planned for {date} yet. Pick another day.", { date: day }) : t("Try another kind, area or time, or fewer words.")}</p>
            </div>
          )}
          <Pager page={result.meta.current_page} last={result.meta.last_page} link={(n) => eventsAddress({ ...filters, page: n })} label={t("More events")} />
        </div>
      )}
    </>
  );
}
