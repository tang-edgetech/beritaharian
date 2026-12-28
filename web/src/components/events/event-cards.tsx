"use client";

import { ImagePlaceholder, MediaImage } from "@/components/news/media-image";
import Link from "@/components/site/link";
import { useLang, useT, useTitleCase } from "@/i18n/client";
import { dateBlock, deadlineText, eventDateText, eventHref, KIND_TONE, kindLabel, priceText, soonText, whereText } from "@/lib/event-links";
import type { EventCard, EventKind } from "@cendol/api-client";
import { ArrowRight, BadgeCheck, CalendarDays, Hourglass, MapPin, Sparkles, Ticket } from "lucide-react";

export function KindChip({ kind, className = "" }: { kind: EventKind; className?: string }) {
  const t = useT();
  return <span className={`event-kind inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${KIND_TONE[kind].chip} ${className}`}>{kindLabel(t, kind)}</span>;
}

/** A tear-off calendar page: month on a coloured strip, big day underneath. */
export function DateBlock({ iso, kind, className = "" }: { iso: string | null; kind: EventKind; className?: string }) {
  const lang = useLang();
  const block = dateBlock(lang, iso);
  if (!block) return null;
  return (
    <span className={`event-date-block flex w-14 shrink-0 flex-col overflow-hidden rounded-xl bg-white text-center shadow-lg ring-1 ring-black/5 dark:bg-santan-900 ${className}`}>
      <span className={`${KIND_TONE[kind].block} py-0.5 text-[0.65rem] font-black tracking-widest text-white uppercase`}>{block.month}</span>
      <span className="font-display text-2xl leading-tight font-black text-gula-900 dark:text-coconut">{block.day}</span>
      <span className="pb-1 text-[0.65rem] font-bold text-santan-500 uppercase">{block.weekday}</span>
    </span>
  );
}

export function SoonBadge({ event }: { event: EventCard }) {
  const t = useT();
  const soon = soonText(t, event);
  if (!soon) return null;
  return (
    <span className="event-soon inline-flex items-center gap-1 rounded-full bg-marigold-400 px-2.5 py-1 text-xs font-black text-gula-900 shadow">
      <Sparkles className="size-3.5" aria-hidden />
      {soon}
    </span>
  );
}

function Deadline({ event }: { event: EventCard }) {
  const t = useT();
  const lang = useLang();
  const deadline = deadlineText(t, lang, event.deadline_at);
  if (!deadline) return null;
  return (
    <p className={`event-deadline inline-flex items-center gap-1.5 text-sm font-bold ${deadline.urgent ? "text-gula-700 dark:text-gula-300" : "text-pandan-700 dark:text-pandan-300"}`}>
      <Hourglass className="size-4 shrink-0" aria-hidden />
      {deadline.text}
    </p>
  );
}

function Organiser({ event }: { event: EventCard }) {
  const t = useT();
  if (!event.organiser) return null;
  return (
    <span className="event-organiser inline-flex min-w-0 items-center gap-1.5 text-sm text-santan-600 dark:text-santan-300">
      {event.organiser.logo ? <MediaImage media={event.organiser.logo} sizes="24px" className="size-6 shrink-0 rounded-full object-cover" /> : null}
      <span className="truncate">{t("By {name}", { name: event.organiser.name })}</span>
      {event.organiser.is_claimed ? <BadgeCheck className="size-4 shrink-0 text-pandan-600" aria-label={t("Run by the owner")} /> : null}
    </span>
  );
}

/** The big one at the top of the Events page: full-width picture, title over it, and the button. */
export function EventHero({ event }: { event: EventCard }) {
  const t = useT();
  const tc = useTitleCase();
  const lang = useLang();
  return (
    <article className="event-hero group relative isolate flex min-h-[26rem] overflow-hidden rounded-3xl bg-gula-950 text-coconut shadow-xl sm:min-h-[30rem]">
      {event.cover ? (
        <MediaImage media={event.cover} sizes="(min-width: 1024px) 66vw, 100vw" priority className="absolute inset-0 -z-10 size-full object-cover transition-transform duration-700 group-hover:scale-105" />
      ) : (
        <span className="absolute inset-0 -z-10 bg-gradient-to-br from-gula-600 via-gula-800 to-pandan-900" aria-hidden />
      )}
      <span className="absolute inset-0 -z-10 bg-gradient-to-t from-gula-950 via-gula-950/60 to-transparent" aria-hidden />
      <div className="flex w-full flex-col justify-between gap-4 p-5 sm:p-8">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <KindChip kind={event.kind} />
            <SoonBadge event={event} />
          </div>
          <DateBlock iso={event.starts_at} kind={event.kind} />
        </div>
        <div className="flex max-w-2xl flex-col gap-3">
          <h2 className="font-display text-3xl leading-tight font-black text-balance drop-shadow-lg sm:text-5xl">
            <Link href={eventHref(event.slug)} className="after:absolute after:inset-0 hover:underline">
              {event.title}
            </Link>
          </h2>
          {event.excerpt ? <p className="line-clamp-3 text-base text-coconut/90 sm:text-lg">{event.excerpt}</p> : null}
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold text-coconut/90">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="size-4" aria-hidden />
              {event.schedule_note ?? eventDateText(lang, event)}
            </span>
            {event.venue_name || event.area ? (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-4" aria-hidden />
                {whereText(event)}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1.5">
              <Ticket className="size-4" aria-hidden />
              {priceText(t, event.price_type, event.price_text)}
            </span>
          </p>
          <span className="relative mt-1 inline-flex h-12 items-center gap-2 self-start rounded-full bg-marigold-400 px-6 font-black text-gula-900 shadow-lg transition-transform group-hover:translate-x-1">
            {tc(t("See the details"))}
            <ArrowRight className="size-5" aria-hidden />
          </span>
        </div>
      </div>
    </article>
  );
}

/** A blog-post card: picture with the date pinned on it, then the story. */
export function EventPostCard({ event }: { event: EventCard }) {
  const t = useT();
  const lang = useLang();
  return (
    <article className="event-post group relative flex h-full flex-col overflow-hidden rounded-card border border-santan-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl dark:border-santan-800 dark:bg-santan-900">
      <div className="relative aspect-[16/10] overflow-hidden bg-santan-100 dark:bg-santan-800">
        {event.cover ? <MediaImage media={event.cover} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="size-full object-cover transition-transform duration-500 group-hover:scale-105" /> : <ImagePlaceholder className="size-full" />}
        <DateBlock iso={event.starts_at} kind={event.kind} className="absolute top-3 left-3" />
        <span className="absolute top-3 right-3 flex flex-col items-end gap-1.5">
          <SoonBadge event={event} />
          {event.price_type === "free" ? <span className="rounded-full bg-pandan-600 px-2.5 py-1 text-xs font-black text-white shadow">{t("Free")}</span> : null}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <KindChip kind={event.kind} className="self-start" />
        <h3 className="font-display text-xl leading-snug font-black text-gula-900 dark:text-coconut">
          <Link href={eventHref(event.slug)} className="after:absolute after:inset-0 group-hover:underline">
            {event.title}
          </Link>
        </h3>
        {event.excerpt ? <p className="line-clamp-2 text-sm text-santan-600 dark:text-santan-300">{event.excerpt}</p> : null}
        <div className="mt-auto flex flex-col gap-1.5 pt-2 text-sm">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <CalendarDays className="size-4 shrink-0 text-santan-500" aria-hidden />
            {event.schedule_note ?? eventDateText(lang, event)}
          </span>
          {event.venue_name || event.area ? (
            <span className="inline-flex items-center gap-1.5 text-santan-600 dark:text-santan-300">
              <MapPin className="size-4 shrink-0 text-santan-500" aria-hidden />
              <span className="truncate">{whereText(event)}</span>
            </span>
          ) : null}
          <Deadline event={event} />
          <Organiser event={event} />
        </div>
      </div>
    </article>
  );
}

/** A long row for the month-by-month list: date on the left, words in the middle, picture on the right. */
export function EventRow({ event }: { event: EventCard }) {
  const t = useT();
  const lang = useLang();
  return (
    <article className="event-row group relative flex gap-4 rounded-card p-3 transition hover:bg-white hover:shadow-md sm:p-4 dark:hover:bg-santan-900">
      <DateBlock iso={event.starts_at} kind={event.kind} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <KindChip kind={event.kind} />
          <span className="text-xs font-bold text-santan-500">{priceText(t, event.price_type, event.price_text)}</span>
        </div>
        <h3 className="font-display text-lg leading-snug font-black text-gula-900 sm:text-xl dark:text-coconut">
          <Link href={eventHref(event.slug)} className="after:absolute after:inset-0 group-hover:underline">
            {event.title}
          </Link>
        </h3>
        <p className="text-sm text-santan-600 dark:text-santan-300">
          {[event.schedule_note ?? eventDateText(lang, event), whereText(event)].filter(Boolean).join(" · ")}
        </p>
        {event.excerpt ? <p className="line-clamp-2 hidden text-sm text-santan-700 sm:block dark:text-santan-200">{event.excerpt}</p> : null}
        <Deadline event={event} />
      </div>
      <div className="hidden w-36 shrink-0 overflow-hidden rounded-xl sm:block md:w-48">
        {event.cover ? <MediaImage media={event.cover} sizes="192px" className="aspect-[4/3] size-full object-cover transition-transform duration-500 group-hover:scale-105" /> : <ImagePlaceholder className="aspect-[4/3] size-full" />}
      </div>
    </article>
  );
}

/** The sign-up deadline as a coloured note, red when it's close. Worked out in the reader's browser, since it changes by the day. */
export function DeadlineNote({ iso }: { iso: string | null }) {
  const t = useT();
  const lang = useLang();
  const deadline = deadlineText(t, lang, iso);
  if (!deadline) return null;
  return (
    <p className={`event-deadline-note flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold ${deadline.urgent ? "bg-gula-100 text-gula-800 dark:bg-gula-950 dark:text-gula-200" : "bg-pandan-50 text-pandan-800 dark:bg-pandan-950 dark:text-pandan-200"}`}>
      <Hourglass className="size-4 shrink-0" aria-hidden />
      {deadline.text}
    </p>
  );
}
