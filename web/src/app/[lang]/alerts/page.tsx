import { AlertsExplorer } from "@/components/civic/alerts-explorer";
import { PillLink } from "@/components/design/buttons";
import { alertFiltersFromSearch } from "@/lib/alert-links";
import { getAlertPins, getAlerts, getAlertSummary, getAlertTypes } from "@/lib/alerts";
import { getAreas } from "@/lib/news";
import type { SearchParams } from "@/types/routes";
import { ArrowLeft, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/site/link";
import { Suspense } from "react";
import { alternatesFor } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const [t, lang, tc] = await Promise.all([getServerT(), getLang(), getServerTitleCase()]);
  return {
    title: tc(t("Alerts in Melaka")),
    description: t("Floods, road hazards and other incidents in Melaka, checked by the Cendol Satay team before they go up."),
    alternates: alternatesFor(lang, "/alerts"),
  };
}

export default async function AlertsPage({ searchParams }: { searchParams: SearchParams }) {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  return (
    <div className="alerts-page site-container flex flex-col gap-5 pt-4 sm:pt-6">
      <Link href="/" className="back-link hidden items-center gap-1 self-start text-sm font-semibold text-santan-600 hover:underline sm:inline-flex dark:text-santan-300">
        <ArrowLeft className="size-4" aria-hidden />
        {tc(t("Today's news"))}
      </Link>
      <header className="alerts-header flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="headline text-4xl text-gula-900 sm:text-5xl dark:text-coconut">{tc(t("Alerts in Melaka"))}</h1>
          <p className="page-lead">{t("Reports from readers that our team has checked. Only our own summary and blurred photos are shown.")}</p>
        </div>
        <PillLink href="/report">
          <Plus className="size-4" aria-hidden />
          {tc(t("Report something"))}
        </PillLink>
      </header>
      <Suspense fallback={<AlertsSkeleton />}>
        <Body searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Body({ searchParams }: { searchParams: SearchParams }) {
  const filters = alertFiltersFromSearch(await searchParams);
  const bySeverity = filters.state !== "resolved" || filters.date ? "severity" : undefined;
  const [types, areas, page, pins, summary] = await Promise.all([getAlertTypes(), getAreas(), getAlerts(filters, 20, bySeverity), getAlertPins(filters), getAlertSummary(filters.area)]);
  return <AlertsExplorer types={types} areas={areas} filters={filters} page={page} pins={pins} summary={summary} />;
}

function AlertsSkeleton() {
  return (
    <div className="alerts-skeleton flex flex-col gap-4" aria-busy>
      <div className="h-24 animate-pulse rounded-card bg-santan-100 dark:bg-santan-900" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="h-72 animate-pulse rounded-card bg-santan-100 dark:bg-santan-900" />
        <div className="h-96 animate-pulse rounded-card bg-santan-100 dark:bg-santan-900" />
      </div>
    </div>
  );
}
