"use client";

import { RouteTabs } from "@/components/route-tabs";
import { Button } from "@/components/ui/button";
import { usePendingEvents } from "@/lib/events";
import { Plus } from "lucide-react";
import Link from "next/link";

/** All Events and the check queue, each its own page. The queue shows how many wait. */
export function EventTabs() {
  const waiting = usePendingEvents().data ?? 0;
  return (
    <RouteTabs
      label="Events"
      tabs={[
        { href: "/events", label: "All Events" },
        { href: "/events/review", label: waiting ? `To Check (${waiting})` : "To Check" },
      ]}
    />
  );
}

export function AddEventButton() {
  return (
    <Button asChild>
      <Link href="/events/create">
        <Plus />
        Add Event
      </Link>
    </Button>
  );
}
