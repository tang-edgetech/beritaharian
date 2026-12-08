"use client";

import { FormMessage } from "@/components/account/auth-ui";
import { formatDate } from "@/lib/format";
import type { OwnerStats } from "@cendol/api-client";
import { BarChart3, Eye, Globe, MousePointerClick, PhoneCall } from "lucide-react";
import Link from "@/components/site/link";
import type { ReactNode } from "react";
import { useLang, useT, useTitleCase } from "@/i18n/client";
import { intlLocale } from "@/i18n/config";
import { buttonClass, PanelSection, PanelSkeleton, useOwnerData } from "./sales-bits";
import { WebsiteStats } from "./website-stats";

/** Stats tab: page views and contact taps over the last 30 days (a Pro and Premium perk), plus promotion clicks. */
export function StatsPanel({ placeId }: { placeId: string }) {
  const t = useT();
  const tc = useTitleCase();
  const { data, error, loading } = useOwnerData<OwnerStats>(`me/businesses/${placeId}/stats`);

  if (loading) return <PanelSkeleton />;
  if (error || !data) return <FormMessage>{error ?? t("We couldn't load your stats.")}</FormMessage>;

  const website = data.website ? <WebsiteStats placeId={placeId} stats={data.website} /> : null;

  if (!data.available || !data.totals) {
    return (
      <div className="stats-panel flex flex-col gap-8">
      {website}
      <div className="stats-locked flex flex-col items-start gap-3 rounded-card border border-santan-200 bg-white p-5 dark:border-santan-800 dark:bg-santan-900">
        <BarChart3 className="size-8 text-santan-400" aria-hidden />
        <h2 className="font-display text-lg font-black">{tc(t("See how many people find you"))}</h2>
        <p className="text-sm text-santan-600 dark:text-santan-300">
          {t("Page views and taps on your call, WhatsApp, website and directions buttons come with the Pro and Premium plans.")}
        </p>
        <Link href={`/my-business/${placeId}/plan`} className={buttonClass.primary}>
          {tc(t("See the plans"))}
        </Link>
      </div>
      </div>
    );
  }

  return (
    <div className="stats-panel flex flex-col gap-8">
      <ul className="stats-totals grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Total icon={<Eye className="size-5" aria-hidden />} label={tc(t("Page views"))} value={data.totals.views} note={t("last 30 days")} />
        <Total icon={<PhoneCall className="size-5" aria-hidden />} label={tc(t("Contact taps"))} value={data.totals.contact_clicks} note={t("last 30 days")} />
        <Total icon={<MousePointerClick className="size-5" aria-hidden />} label={tc(t("Promotion clicks"))} value={data.promotion_clicks ?? 0} note={t("all your promotions")} />
        <Total icon={<Globe className="size-5" aria-hidden />} label={tc(t("Official Website taps"))} value={data.totals.website_clicks ?? 0} note={t("visitors we sent to your own website")} />
      </ul>
      <PanelSection name="stats-views" scope={placeId} title={tc(t("Page views per day"))}>
        <DayBars days={data.days.map((d) => ({ day: d.day, value: d.views }))} label={t("Page views")} tone="fill-pandan-600 dark:fill-pandan-400" />
      </PanelSection>
      <PanelSection name="stats-contacts" scope={placeId} title={tc(t("Contact taps per day"))} lead={t("Taps on call, WhatsApp, email, website and directions on your page.")}>
        <DayBars days={data.days.map((d) => ({ day: d.day, value: d.contact_clicks }))} label={t("Contact taps")} tone="fill-marigold-500 dark:fill-marigold-400" />
      </PanelSection>
      {website}
    </div>
  );
}

export function Total({ icon, label, value, note }: { icon: ReactNode; label: string; value: number; note: string }) {
  const lang = useLang();
  return (
    <li className="stats-total flex flex-col gap-1 rounded-card border border-santan-200 bg-white p-4 dark:border-santan-800 dark:bg-santan-900">
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-santan-600 dark:text-santan-300">
        {icon}
        {label}
      </span>
      <span className="font-display text-3xl font-black tabular-nums">{value.toLocaleString(intlLocale(lang))}</span>
      <span className="text-xs text-santan-500">{note}</span>
    </li>
  );
}

/** A plain bar chart: the bars are a picture, and the same numbers sit in a table for screen readers. */
export function DayBars({ days, label, tone }: { days: { day: string; value: number }[]; label: string; tone: string }) {
  const t = useT();
  const lang = useLang();
  const max = Math.max(1, ...days.map((d) => d.value));
  const width = 10;
  const height = 100;
  return (
    <figure className="day-bars flex flex-col gap-1">
      <div className="day-bars-chart flex gap-2">
        <div className="day-bars-axis flex flex-col justify-between text-right text-xs text-santan-500 tabular-nums" aria-hidden>
          <span>{max}</span>
          <span>0</span>
        </div>
        <svg viewBox={`0 0 ${days.length * width} ${height}`} preserveAspectRatio="none" className="day-bars-svg h-36 w-full min-w-0 flex-1 rounded-lg bg-santan-100 dark:bg-santan-950" aria-hidden>
          {days.map((d, i) => {
            const h = (d.value / max) * (height - 4);
            return (
              <rect key={d.day} x={i * width + 1.5} y={height - h} width={width - 3} height={h} className={tone}>
                <title>{`${formatDate(d.day, lang)}: ${d.value}`}</title>
              </rect>
            );
          })}
        </svg>
      </div>
      <figcaption className="flex justify-between pl-6 text-xs text-santan-500">
        <span>{formatDate(days[0]?.day, lang)}</span>
        <span>{formatDate(days[days.length - 1]?.day, lang)}</span>
      </figcaption>
      <table className="sr-only">
        <caption>{t("{label} per day, last {count} days", { label, count: days.length })}</caption>
        <thead>
          <tr>
            <th scope="col">{t("Day")}</th>
            <th scope="col">{label}</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.day}>
              <th scope="row">{formatDate(d.day, lang)}</th>
              <td>{d.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
