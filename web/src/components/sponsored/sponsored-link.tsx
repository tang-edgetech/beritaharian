"use client";

import { trackSponsoredClick } from "@/lib/track";
import Link from "@/components/site/link";
import type { ComponentProps } from "react";

/** A link inside a sponsored card or shout-out. Counts the click for the business, then opens the place. */
export function SponsoredLink({ placementId, onClick, ...link }: ComponentProps<typeof Link> & { placementId: string }) {
  return (
    <Link
      {...link}
      onClick={(event) => {
        trackSponsoredClick(placementId);
        onClick?.(event);
      }}
    />
  );
}
