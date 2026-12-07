import { ReportPageBody } from "@/components/civic/report-form";
import { getAlertTypes, getReportLimits } from "@/lib/alerts";
import type { Metadata } from "next";
import { Suspense } from "react";
import { alternatesFor } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const [t, lang, tc] = await Promise.all([getServerT(), getLang(), getServerTitleCase()]);
  return {
    title: tc(t("Report something")),
    description: t("Tell the Cendol Satay team about a flood, road hazard or anything happening on your street in Melaka."),
    alternates: alternatesFor(lang, "/report"),
  };
}

export default function ReportPage() {
  return (
    <Suspense fallback={<div className="site-container h-96 animate-pulse py-6" aria-busy />}>
      <Body />
    </Suspense>
  );
}

async function Body() {
  const [types, limits] = await Promise.all([getAlertTypes(), getReportLimits()]);
  return <ReportPageBody types={types} limits={limits} />;
}
