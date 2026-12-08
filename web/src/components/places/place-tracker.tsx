"use client";

import { trackPlaceContact, trackPlaceView } from "@/lib/track";
import { useEffect, type AnchorHTMLAttributes } from "react";

/** Counts one view of a place page for the owner's stats (in the browser only). Draws nothing. */
export function PlaceViewCounter({ slug }: { slug: string }) {
  useEffect(() => {
    trackPlaceView(slug);
  }, [slug]);
  return null;
}

/** A contact button on a place page (call, WhatsApp, email, website, directions) that counts the tap for the owner's stats. */
export function ContactLink({ slug, kind, onClick, ...anchor }: AnchorHTMLAttributes<HTMLAnchorElement> & { slug: string; kind?: "website" }) {
  return (
    <a
      {...anchor}
      onClick={(event) => {
        trackPlaceContact(slug, kind);
        onClick?.(event);
      }}
    />
  );
}
