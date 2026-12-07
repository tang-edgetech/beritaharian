/*
  Small counters sent from the reader's browser: sponsored clicks, place-page views and contact taps.
  Fire-and-forget (keepalive lets them finish while the browser moves to the next page). Never sent while rendering on the server.
*/

const API = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1").replace(/\/$/, "");

export function ping(path: string) {
  if (typeof window === "undefined") return;
  void fetch(`${API}/${path.replace(/^\//, "")}`, { method: "POST", headers: { Accept: "application/json" }, keepalive: true }).catch(() => undefined);
}

export const trackSponsoredClick = (id: string) => ping(`public/sponsored/${encodeURIComponent(id)}/click`);
export const trackPlaceContact = (slug: string) => ping(`public/places/${encodeURIComponent(slug)}/contact`);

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
