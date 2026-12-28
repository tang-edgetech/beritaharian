import { MyReportsList, type MyReportsFilter } from "@/components/civic/my-reports-list";
import { one, type SearchParams } from "@/types/routes";
import type { Metadata } from "next";
import { Suspense } from "react";
import { getServerT, getServerTitleCase } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  return { title: tc(t("Your reports")), robots: { index: false } };
}

export default function MyReportsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-card bg-santan-100 dark:bg-santan-900" aria-busy />}>
      <Body searchParams={searchParams} />
    </Suspense>
  );
}

async function Body({ searchParams }: { searchParams: SearchParams }) {
  const state = one((await searchParams).state);
  const filter: MyReportsFilter = state === "open" || state === "decided" ? state : "";
  return <MyReportsList state={filter} />;
}
