import { MyReportView } from "@/components/civic/my-report-view";
import { getReportLimits } from "@/lib/alerts";
import type { RouteParams } from "@/types/routes";
import type { Metadata } from "next";
import { Suspense } from "react";
import { getServerT, getServerTitleCase } from "@/i18n/server";

type Props = { params: RouteParams<"ref"> };

export async function generateMetadata(): Promise<Metadata> {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  return { title: tc(t("Your report")), robots: { index: false } };
}

export default function MyReportPage({ params }: Props) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-card bg-santan-100 dark:bg-santan-900" aria-busy />}>
      <Body params={params} />
    </Suspense>
  );
}

async function Body({ params }: Props) {
  const [{ ref }, limits] = await Promise.all([params, getReportLimits()]);
  return <MyReportView key={ref} reference={decodeURIComponent(ref)} limits={limits} />;
}
