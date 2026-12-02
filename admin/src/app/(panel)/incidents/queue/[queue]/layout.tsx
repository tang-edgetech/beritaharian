"use client";

import { IncidentQueueView } from "@/components/civic/incident-queue-view";
import type { ReactNode } from "react";

/** Kept mounted while the preview changes (/incidents/queue/{queue} and …/{ref}), so the list keeps its place. */
export default function IncidentQueueLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <IncidentQueueView />
      {children}
    </>
  );
}
