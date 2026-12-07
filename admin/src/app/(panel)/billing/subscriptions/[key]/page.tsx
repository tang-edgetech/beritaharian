"use client";

import { SubscriptionDetail } from "@/components/billing/subscription-detail";
import { SubscriptionListing } from "@/components/billing/subscription-listing";
import { StatTile } from "@/components/billing/money-text";
import { PageHeader } from "@/components/page-header";
import { RouteTabs } from "@/components/route-tabs";
import { useAuth } from "@/lib/auth";
import { SALES_VIEW, SUBSCRIPTION_TABS, useSalesSummary } from "@/lib/sales";
import { useParams } from "next/navigation";

/** /billing/subscriptions/{tab} lists plan orders; /billing/subscriptions/{id} opens one. */
export default function SubscriptionsKeyPage() {
  const { key } = useParams<{ key: string }>();
  const { can } = useAuth();
  const summary = useSalesSummary();
  const tab = SUBSCRIPTION_TABS.find((t) => t.key === key);

  if (!SALES_VIEW.some((p) => can(p))) return <p className="panel-card">You don&apos;t have permission to see subscriptions.</p>;
  if (!tab) return <SubscriptionDetail id={key} />;

  const tabs = SUBSCRIPTION_TABS.map((t) => {
    const count = t.key === "renewal-unpaid" ? summary.data?.subscriptions_past_due : undefined;
    return { href: `/billing/subscriptions/${t.key}`, label: count ? `${t.label} (${count})` : t.label };
  });

  return (
    <>
      <PageHeader title="Subscriptions" description={tab.description} />
      {summary.data ? (
        <div className="subscription-stats grid grid-cols-2 gap-3 sm:grid-cols-3">
          <StatTile label="Plans Running">{summary.data.subscriptions_live}</StatTile>
          <StatTile label="Renewal Unpaid" tone={summary.data.subscriptions_past_due ? "danger" : undefined}>
            {summary.data.subscriptions_past_due}
          </StatTile>
          <StatTile label="Value per Month">{summary.data.monthly_value}</StatTile>
        </div>
      ) : null}
      <RouteTabs label="Subscription status" tabs={tabs} />
      <SubscriptionListing key={tab.key} tab={tab.key} statuses={tab.statuses} />
    </>
  );
}
