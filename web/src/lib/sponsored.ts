import type { SponsoredItem } from "@cendol/api-client";
import { cacheLife, cacheTag } from "next/cache";
import { getLang } from "@/i18n/server";

/*
  Paid placements for the public site, fetched on the server. Only what is paid and running today comes back.
  Cached briefly under the "sponsored" tag; the API drops that tag when a booking starts, stops or changes.
*/

const API = (process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1").replace(/\/$/, "");

export type SponsoredSlot = "home_top" | "sector_top" | "area_top" | "shoutout_strip";

export async function getSponsored(slot: SponsoredSlot, scope: { sector?: string; area?: string } = {}): Promise<SponsoredItem[]> {
  "use cache";
  cacheTag("sponsored");
  const params = new URLSearchParams({ slot });
  if (scope.sector) params.set("sector", scope.sector);
  if (scope.area) params.set("area", scope.area);
  try {
    const response = await fetch(`${API}/public/sponsored?${params.toString()}`, { headers: { Accept: "application/json", "X-Locale": await getLang() } });
    if (!response.ok) throw new Error(String(response.status));
    const body = (await response.json()) as { data: SponsoredItem[] };
    // bookings start and end at midnight, so a short life keeps the slots honest without the API's nudge
    cacheLife({ stale: 30, revalidate: 120, expire: 600 });
    return Array.isArray(body.data) ? body.data : [];
  } catch {
    cacheLife("seconds");
    return [];
  }
}
