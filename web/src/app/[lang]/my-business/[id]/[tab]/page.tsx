import { BusinessTab } from "@/components/business/business-tab";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";

export async function generateMetadata(): Promise<Metadata> {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  return { title: tc(t("Manage your place")), robots: { index: false } };
}

export default function BusinessTabPage() {
  return (
    <Suspense fallback={<div className="site-container h-96 animate-pulse py-6" aria-busy />}>
      <BusinessTab />
    </Suspense>
  );
}
