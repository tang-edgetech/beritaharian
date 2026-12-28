"use client";

import { EventForm } from "@/components/events/event-form";
import { PageHeader } from "@/components/page-header";

export default function CreateEventPage() {
  return (
    <>
      <PageHeader back="/events" backLabel="Events" title="Add Event" description="A cover that makes people stop, a teaser, the details, and where to sign up." />
      <EventForm />
    </>
  );
}
