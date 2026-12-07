import { BusinessTab } from "@/components/business/business-tab";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";

export async function generateMetadata(): Promise<Metadata> {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  return { title: tc(t("Your website")), robots: { index: false } };
}

/** The owner's website, one step per address: /my-business/{id}/website/template and /website/content. */
export default function BusinessWebsiteStepPage() {
  return (
    <Suspense fallback={<div className="site-container h-96 animate-pulse py-6" aria-busy />}>
      <BusinessTab />
    </Suspense>
  );
}
