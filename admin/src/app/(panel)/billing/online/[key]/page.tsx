"use client";

import { OnlinePaymentDetail } from "@/components/billing/online-payment-detail";
import { OnlinePaymentListing } from "@/components/billing/online-payment-listing";
import { PageHeader } from "@/components/page-header";
import { RouteTabs } from "@/components/route-tabs";
import { useAuth } from "@/lib/auth";
import { ONLINE_TABS } from "@/lib/online-payments";
import { useSalesSummary } from "@/lib/sales";
import { useParams } from "next/navigation";

/** /billing/online/{tab} lists pay-online attempts; /billing/online/{id} opens one. */
export default function OnlinePaymentsKeyPage() {
  const { key } = useParams<{ key: string }>();
  const { can } = useAuth();
  const summary = useSalesSummary();
  const tab = ONLINE_TABS.find((t) => t.key === key);

  if (!can("billing.view")) return <p className="panel-card">You don&apos;t have permission to see online payments.</p>;
  if (!tab) return <OnlinePaymentDetail id={key} />;

  const tabs = ONLINE_TABS.map((t) => {
    const count = summary.data && t.count ? t.count(summary.data) : 0;
    return { href: `/billing/online/${t.key}`, label: count ? `${t.label} (${count})` : t.label };
  });

  return (
    <>
      <PageHeader title="Online Payments" description={tab.description} />
      <RouteTabs label="Online payment status" tabs={tabs} />
      <OnlinePaymentListing key={tab.key} tab={tab.key} statuses={tab.statuses} />
    </>
  );
}
