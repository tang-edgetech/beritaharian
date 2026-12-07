"use client";

import { PageHeader } from "@/components/page-header";
import { WebsiteTabs } from "@/components/websites/website-bits";
import { WEBSITE_TAB_TITLES, WebsiteListing } from "@/components/websites/website-listing";

export default function WebsitesSuspendedPage() {
  return (
    <>
      <PageHeader back="/directory/websites" backLabel="Waiting for Review" title="Business Websites" description={WEBSITE_TAB_TITLES.suspended} />
      <WebsiteTabs />
      <WebsiteListing tab="suspended" />
    </>
  );
}
