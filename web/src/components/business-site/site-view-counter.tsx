"use client";

import { trackSiteView } from "@/lib/track";
import { useEffect } from "react";

/** Counts one visit of a business website for the owner (in the browser only). Draws nothing. */
export function SiteViewCounter({ slug }: { slug: string }) {
  useEffect(() => {
    trackSiteView(slug);
  }, [slug]);
  return null;
}
