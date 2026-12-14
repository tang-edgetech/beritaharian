"use client";

import { PartnerTabs, SubmissionListing } from "@/components/partners/partner-listing";
import { PageHeader } from "@/components/page-header";

export default function IncomingStoriesPage() {
  return (
    <>
      <PageHeader
        title="Partners"
        description="Stories partners sent us. Each one waits in the newsroom's review queue until an editor checks and publishes it."
      />
      <PartnerTabs />
      <SubmissionListing />
    </>
  );
}
