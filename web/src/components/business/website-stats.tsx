"use client";

import { useLang, useT, useTitleCase } from "@/i18n/client";
import { intlLocale } from "@/i18n/config";
import Link from "@/components/site/link";
import type { SiteStats } from "@cendol/api-client";
import { Eye, MessageCircle, Navigation, PhoneCall } from "lucide-react";
import { PanelSection } from "./sales-bits";
import { DayBars, Total } from "./stats-panel";

/**
 * The business website's own counts in the Stats tab: visits, taps on WhatsApp / call / directions,
 * visits per day, and how far down the page people get (share of visits that reached each section).
 */
export function WebsiteStats({ placeId, stats }: { placeId: string; stats: SiteStats }) {
  const t = useT();
  const tc = useTitleCase();
  const lang = useLang();
  const note = t("last {count} days", { count: stats.days });

  return (
    <section className="website-stats flex flex-col gap-5 rounded-card border border-pandan-200 bg-pandan-50/40 p-4 sm:p-5 dark:border-pandan-900 dark:bg-pandan-950/30" aria-labelledby="website-stats-title">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h2 id="website-stats-title" className="font-display text-xl font-black">
            {tc(t("Your website"))}
          </h2>
          <p className="text-sm text-santan-600 dark:text-santan-300">
            {stats.status === "live"
              ? t("{count} visits since it went live.", { count: stats.all_time_visits.toLocaleString(intlLocale(lang)) })
              : t("Your website isn't live right now, so new visits aren't counted.")}
          </p>
        </div>
        <Link href={`/my-business/${placeId}/website`} className="text-sm font-bold text-pandan-700 hover:underline dark:text-pandan-300">
          {tc(t("Edit website"))}
        </Link>
      </div>

      <ul className="website-stats-totals grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Total icon={<Eye className="size-5" aria-hidden />} label={tc(t("Visits"))} value={stats.totals.visits} note={note} />
        <Total icon={<MessageCircle className="size-5" aria-hidden />} label={tc(t("WhatsApp taps"))} value={stats.totals.whatsapp} note={note} />
        <Total icon={<PhoneCall className="size-5" aria-hidden />} label={tc(t("Call taps"))} value={stats.totals.calls} note={note} />
        <Total icon={<Navigation className="size-5" aria-hidden />} label={tc(t("Directions taps"))} value={stats.totals.directions} note={note} />
      </ul>

      <PanelSection name="website-stats-visits" scope={placeId} title={tc(t("Website visits per day"))}>
        <DayBars days={stats.daily.map((d) => ({ day: d.day, value: d.visits }))} label={t("Visits")} tone="fill-pandan-600 dark:fill-pandan-400" />
      </PanelSection>

      <PanelSection
        name="website-stats-sections"
        scope={placeId}
        title={tc(t("Most viewed sections"))}
        lead={t("How many visits scrolled down to each part of your page. Put what matters most near the top.")}
      >
        {stats.sections.length ? (
          <ol className="website-stats-sections flex flex-col gap-2">
            {stats.sections.map((section) => (
              <li key={section.key} className="website-stats-section flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-semibold">{t(section.label)}</span>
                  <span className="text-santan-600 tabular-nums dark:text-santan-300">
                    {t("{views} views · {percent}% of visits", { views: section.views.toLocaleString(intlLocale(lang)), percent: section.percent })}
                  </span>
                </div>
                <svg viewBox="0 0 100 2" preserveAspectRatio="none" className="website-stats-bar h-2 w-full overflow-hidden rounded-full bg-santan-100 dark:bg-santan-800" aria-hidden>
                  <rect width={section.percent} height="2" className="fill-pandan-600 dark:fill-pandan-400" />
                </svg>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-santan-500">{t("No section views yet. They show up once people visit your website.")}</p>
        )}
      </PanelSection>
    </section>
  );
}
