"use client";

import { PageHeader } from "@/components/page-header";
import { LayoutRequestListing } from "@/components/websites/layout-request-listing";
import { WebsiteTabs } from "@/components/websites/website-bits";

export default function LayoutRequestsPage() {
  return (
    <>
      <PageHeader
        back="/directory/websites"
        backLabel="Websites"
        title="Custom Layouts"
        description="Owners asking for a layout beyond the templates. Send a quote (it goes out as an invoice), build it once paid, then mark it done."
      />
      <WebsiteTabs />
      <LayoutRequestListing />
    </>
  );
}
