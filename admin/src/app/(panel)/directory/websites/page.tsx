"use client";

import { PageHeader } from "@/components/page-header";
import { WebsiteTabs } from "@/components/websites/website-bits";
import { WEBSITE_TAB_TITLES, WebsiteListing } from "@/components/websites/website-listing";

export default function WebsitesReviewPage() {
  return (
    <>
      <PageHeader title="Business Websites" description={WEBSITE_TAB_TITLES.review} />
      <WebsiteTabs />
      <WebsiteListing tab="review" />
    </>
  );
}
