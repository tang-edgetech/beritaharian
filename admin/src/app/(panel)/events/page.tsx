"use client";

import { AddEventButton, EventTabs } from "@/components/events/event-tabs";
import { EventListing } from "@/components/events/event-listing";
import { PageHeader } from "@/components/page-header";

export default function EventsPage() {
  return (
    <>
      <PageHeader title="Events" description="What's on in Melaka, written up like a short blog post with a button to sign up, buy tickets or find out more on the organiser's own page." actions={<AddEventButton />} />
      <EventTabs />
      <EventListing />
    </>
  );
}
