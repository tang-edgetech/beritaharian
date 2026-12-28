import { BusinessTab } from "@/components/business/business-tab";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";

export async function generateMetadata(): Promise<Metadata> {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  return { title: tc(t("Your events")), robots: { index: false } };
}

/** One event of the owner's: /my-business/{id}/events/new to send one in, /events/{eventId} to change it. */
export default function BusinessEventPage() {
  return (
    <Suspense fallback={<div className="site-container h-96 animate-pulse py-6" aria-busy />}>
      <BusinessTab section="events" />
    </Suspense>
  );
}
