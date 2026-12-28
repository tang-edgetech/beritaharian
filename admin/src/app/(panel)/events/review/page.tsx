"use client";

import { EventTabs } from "@/components/events/event-tabs";
import { EventListing } from "@/components/events/event-listing";
import { PageHeader } from "@/components/page-header";

export default function EventReviewPage() {
  return (
    <>
      <PageHeader back="/events" backLabel="Events" title="Events to Check" description="Sent in by businesses from My Business. Open one to check it, add a map pin if it's missing, then publish it or send it back with a note." />
      <EventTabs />
      <EventListing queue />
    </>
  );
}
