"use client";

import { PlacementDetail } from "@/components/billing/placement-detail";
import { PlacementListing } from "@/components/billing/placement-listing";
import { ShowingNowOrder } from "@/components/billing/showing-now-order";
import { PageHeader } from "@/components/page-header";
import { RouteTabs } from "@/components/route-tabs";
import { useAuth } from "@/lib/auth";
import { PLACEMENT_QUEUES, PROMOTIONS_VIEW, useSalesSummary } from "@/lib/sales";
import { useParams } from "next/navigation";

/** /billing/promotions/{queue} lists bookings; /billing/promotions/{id} opens one. */
export default function PromotionsKeyPage() {
  const { key } = useParams<{ key: string }>();
  const { can } = useAuth();
  const summary = useSalesSummary();
  const queue = PLACEMENT_QUEUES.find((q) => q.key === key);

  if (!PROMOTIONS_VIEW.some((p) => can(p))) return <p className="panel-card">You don&apos;t have permission to see promotion bookings.</p>;
  if (!queue) return <PlacementDetail id={key} />;

  const tabs = PLACEMENT_QUEUES.map((q) => {
    const count = summary.data && q.count ? q.count(summary.data) : null;
    return { href: `/billing/promotions/${q.key}`, label: count !== null ? `${q.label} (${count})` : q.label };
  });

  return (
    <>
      <PageHeader title="Advert Bookings" description={queue.description} />
      <RouteTabs label="Advert bookings" tabs={tabs} />
      {queue.key === "live" ? <ShowingNowOrder /> : null}
      <PlacementListing key={queue.key} queue={queue.key} />
    </>
  );
}
