"use client";

import { trackSiteSections, trackSiteTap, trackSiteView, type SiteTap } from "@/lib/track";
import { useEffect } from "react";

/** Which button a link is, from where it goes: WhatsApp, a phone call or map directions. */
function tapKind(href: string): SiteTap | null {
  if (href.startsWith("tel:")) return "call";
  if (/^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(href)) return "whatsapp";
  if (/^https:\/\/www\.google\.com\/maps\/dir\//.test(href)) return "directions";
  return null;
}

/**
 * Counts for the owner's Stats tab, in the browser only. Draws nothing.
 * One visit per page, taps on WhatsApp / call / directions links anywhere on the page, and the sections
 * the visitor scrolled to (at least a third on screen), sent once when they leave or hide the page.
 * Only counts are sent; nothing about the visitor.
 */
export function SiteTracker({ slug }: { slug: string }) {
  useEffect(() => {
    trackSiteView(slug);

    function onClick(event: MouseEvent) {
      const link = (event.target as Element | null)?.closest?.("a[href]");
      const kind = link ? tapKind(link.getAttribute("href") ?? "") : null;
      if (kind) trackSiteTap(slug, kind);
    }
    document.addEventListener("click", onClick);

    const seen = new Set<string>();
    let sent = false;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.target.id) {
            seen.add(entry.target.id);
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.33 },
    );
    document.querySelectorAll("section.site-block[id]").forEach((section) => observer.observe(section));

    function flush() {
      if (sent || !seen.size) return;
      sent = true;
      trackSiteSections(slug, [...seen]);
    }
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);

    return () => {
      // moving to another page of the same site also ends this page's visit
      flush();
      observer.disconnect();
      document.removeEventListener("click", onClick);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
    };
  }, [slug]);

  return null;
}
