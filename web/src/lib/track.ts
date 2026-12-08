/*
  Small counters sent from the reader's browser: sponsored clicks, place-page views and contact taps.
  Fire-and-forget (keepalive lets them finish while the browser moves to the next page). Never sent while rendering on the server.
*/

const API = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1").replace(/\/$/, "");

export function ping(path: string, body?: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  void fetch(`${API}/${path.replace(/^\//, "")}`, {
    method: "POST",
    headers: body ? { Accept: "application/json", "Content-Type": "application/json" } : { Accept: "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    keepalive: true,
  }).catch(() => undefined);
}

export const trackSponsoredClick = (id: string) => ping(`public/sponsored/${encodeURIComponent(id)}/click`);
/** A contact tap on a place page; kind "website" is the "Official Website" button, also counted on its own. */
export const trackPlaceContact = (slug: string, kind?: "website") => ping(`public/places/${encodeURIComponent(slug)}/contact`, kind ? { kind } : undefined);

// one view per page visit: React's dev double-run and quick re-shows of a kept page count once
const recentViews = new Map<string, number>();

export function trackPlaceView(slug: string) {
  const now = Date.now();
  if (now - (recentViews.get(slug) ?? 0) < 5000) return;
  recentViews.set(slug, now);
  ping(`public/places/${encodeURIComponent(slug)}/view`);
}

/** One visit of a business website (/site/{slug}), for the owner's Website tab. */
export function trackSiteView(slug: string) {
  const key = `site:${slug}`;
  const now = Date.now();
  if (now - (recentViews.get(key) ?? 0) < 5000) return;
  recentViews.set(key, now);
  ping(`public/sites/${encodeURIComponent(slug)}/view`);
}

export type SiteTap = "whatsapp" | "call" | "directions";

/** A tap on a business website's WhatsApp, call or directions button. */
export const trackSiteTap = (slug: string, kind: SiteTap) => ping(`public/sites/${encodeURIComponent(slug)}/tap`, { kind });

/** The sections one visit scrolled to, sent once when the visitor leaves or hides the page. */
export function trackSiteSections(slug: string, sections: string[]) {
  if (sections.length) ping(`public/sites/${encodeURIComponent(slug)}/sections`, { sections });
}
