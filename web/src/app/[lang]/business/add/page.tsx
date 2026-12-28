import { SuggestForm } from "@/components/places/suggest-form";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import { getAreas } from "@/lib/news";
import { getSectors } from "@/lib/places";
import type { Metadata } from "next";
import { Suspense } from "react";

export async function generateMetadata(): Promise<Metadata> {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  return { title: tc(t("Add a business or sight")), robots: { index: false } };
}

export default function AddBusinessPage() {
  return (
    <Suspense fallback={<div className="site-container h-96 animate-pulse py-6" aria-busy />}>
      <Body />
    </Suspense>
  );
}

async function Body() {
  const [sectors, areas] = await Promise.all([getSectors(), getAreas()]);
  return <SuggestForm sectors={sectors} areas={areas} />;
}
