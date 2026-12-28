"use client";

import type { AlertCard, AlertSummary, IncidentSeverity, IncidentType } from "@cendol/api-client";
import { BadgeCheck, ChevronDown, ChevronUp, MapPin, TriangleAlert } from "lucide-react";
import Link from "@/components/site/link";
import { useLang, useT, useTitleCase } from "@/i18n/client";
import { plural } from "@/i18n/translate";
import { alertHref, alertsAddress, alertStateLook, SEVERITY, type AlertFilters } from "@/lib/alert-links";
import { formatDateTime, formatDay, formatWeekday, melakaDay } from "@/lib/format";
import { useState } from "react";
import { DayRow } from "../design/day-row";
import { MediaImage } from "../news/media-image";
import { IncidentIcon } from "./alert-bits";

/* The tiles of the live alerts board. Calm on purpose: solid colours, no movement, no decoration on safety information. */

/** The last seven days. The last one is "Now": what is active at this moment. */
export function AlertDays({ days, chosen, onChoose, disabled }: { days: AlertSummary["days"]; /** a day, "now", or null when something else is shown (resolved alerts) */ chosen: string | null; onChoose: (date: string | undefined) => void; disabled?: boolean }) {
  const t = useT();
  const tc = useTitleCase();
  const lang = useLang();
  return (
    <DayRow
      label={t("Choose a day")}
      disabled={disabled}
      items={days.map((day, index) => {
        const now = index === days.length - 1;
        const when = melakaDay(day.date);
        return {
          key: day.date,
          top: now ? tc(t("Now")) : formatWeekday(when, lang),
          day: Number(day.date.slice(8)),
          count: day.count,
          active: chosen === (now ? "now" : day.date),
          title: now ? t("Active alerts now") : `${formatDay(when, lang)}: ${plural(t, day.count, "{count} alert", "{count} alerts")}`,
          onSelect: () => onChoose(now ? undefined : day.date),
        };
      })}
    />
  );
}

export function AlertNumbers({ summary }: { summary: AlertSummary }) {
  const t = useT();
  const tc = useTitleCase();
  const numbers = [
    { label: tc(t("Active now")), value: summary.active },
    { label: tc(t("New in 7 days")), value: summary.new_7_days },
    { label: tc(t("Ended in 7 days")), value: summary.resolved_7_days },
  ];
  return (
    <dl className="alert-numbers alert-tile grid grid-cols-3 gap-2 text-center">
      {numbers.map((n) => (
        <div key={n.label} className="flex flex-col-reverse justify-end gap-0.5">
          <dt className="text-xs leading-tight text-santan-600 sm:text-sm dark:text-santan-300">{n.label}</dt>
          <dd className="headline text-3xl text-gula-900 dark:text-coconut">{n.value}</dd>
        </div>
      ))}
    </dl>
  );
}

const LEAD_TONE: Record<IncidentSeverity, string> = {
  critical: "bg-alert-800 text-white",
  high: "bg-alert-600 text-white",
  medium: "bg-satay-600 text-coconut",
  low: "bg-gula-800 text-coconut",
};

/** The most serious alert, largest on the board. */
export function LeadAlert({ alert }: { alert: AlertCard }) {
  const t = useT();
  const tc = useTitleCase();
  const lang = useLang();
  const resolved = alert.state === "resolved";
  return (
    <article data-alert={alert.ref} className={`lead-alert group relative flex min-w-0 flex-col gap-3 rounded-card p-5 has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-pandan-500 ${resolved ? "bg-santan-700 text-white" : (LEAD_TONE[alert.severity] ?? LEAD_TONE.medium)}`}>
      <p className="lead-alert-state flex items-center gap-2 text-sm font-bold">
        <TriangleAlert className="size-5 shrink-0" aria-hidden />
        {[alertStateLook(alert).label, (SEVERITY[alert.severity] ?? SEVERITY.medium).label].map((label) => tc(t(label))).join(", ")}
      </p>
      <h2 className="headline text-3xl sm:text-4xl">
        <Link href={alertHref(alert.ref)} className="lead-alert-link decoration-2 underline-offset-4 outline-none group-hover:underline after:absolute after:inset-0 after:rounded-card">
          {alert.title}
        </Link>
      </h2>
      <p className="lead-alert-summary line-clamp-4">{alert.summary}</p>
      {alert.cover ? <MediaImage media={alert.cover} sizes="(min-width: 1024px) 40vw, 100vw" priority className="lead-alert-photo aspect-[5/2] w-full rounded-xl object-cover" /> : null}
      <p className="lead-alert-where flex items-start gap-1.5 text-sm font-semibold">
        <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span className="min-w-0">{[alert.place, alert.area?.name].filter(Boolean).join(" · ") || "Melaka"}</span>
      </p>
      <p className="lead-alert-checked flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="inline-flex items-center gap-1.5">
          <BadgeCheck className="size-4 shrink-0" aria-hidden />
          {t("Checked by our team")}
        </span>
        <span>
          {resolved && alert.resolved_at ? (alert.expired ? t("Ended {date}", { date: formatDateTime(alert.resolved_at, lang) }) : t("Resolved {date}", { date: formatDateTime(alert.resolved_at, lang) })) : t("Published {date}", { date: formatDateTime(alert.published_at, lang) })}
        </span>
      </p>
      {alert.expires_at ? <p className="lead-alert-ends text-sm">{t("Ends {date} unless someone nearby says it's still there.", { date: formatDateTime(alert.expires_at, lang) })}</p> : null}
    </article>
  );
}

/** How many kinds show before "More types". */
const FIRST_TYPES = 5;

/** The kinds of alert below the map, with how many are active now. Kinds with alerts come first. */
export function AlertTypes({ types, filters, counts }: { types: IncidentType[]; filters: AlertFilters; counts: Record<string, number> | null }) {
  const t = useT();
  const tc = useTitleCase();
  const [open, setOpen] = useState(false);
  const matters = (type: IncidentType) => (type.slug === filters.type ? 2 : counts?.[type.slug] ? 1 : 0);
  const sorted = [...types].sort((a, b) => matters(b) - matters(a));
  const shown = open ? sorted : sorted.slice(0, Math.max(FIRST_TYPES, sorted.filter((type) => matters(type)).length));
  const Arrow = open ? ChevronUp : ChevronDown;
  const pill = (active: boolean) =>
    `alert-type inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold whitespace-nowrap ${active ? "bg-alert-600 text-white" : "bg-gula-100 text-gula-900 hover:bg-gula-200 dark:bg-gula-800 dark:text-coconut dark:hover:bg-gula-700"}`;
  return (
    <nav className="alert-types flex flex-wrap gap-2" aria-label={t("Kinds of alerts")}>
      <Link href={alertsAddress({ ...filters, type: undefined, page: 1 })} scroll={false} replace aria-current={filters.type ? undefined : "page"} className={pill(!filters.type)}>
        {tc(t("All"))}
      </Link>
      {shown.map((type) => (
        <Link key={type.slug} href={alertsAddress({ ...filters, type: type.slug, page: 1 })} scroll={false} replace aria-current={filters.type === type.slug ? "page" : undefined} className={pill(filters.type === type.slug)}>
          <IncidentIcon icon={type.icon} className="size-4" />
          {tc(type.name)}
          {counts ? <span className="tabular-nums opacity-80">{counts[type.slug] ?? 0}</span> : null}
        </Link>
      ))}
      {sorted.length > shown.length || open ? (
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="inline-flex h-9 items-center gap-1 rounded-full px-2 text-sm font-bold hover:underline">
          {open ? tc(t("Fewer types")) : tc(t("More types"))}
          <Arrow className="size-4" aria-hidden />
        </button>
      ) : null}
    </nav>
  );
}
