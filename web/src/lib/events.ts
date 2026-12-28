import type { EventCard, EventDetail, EventFront, EventKind, EventPin, SimplePage } from "@cendol/api-client";
import { cacheLife, cacheTag } from "next/cache";
import { getLang } from "@/i18n/server";
import { eventsQuery, type EventFilters } from "./event-links";

/*
  What's on, fetched on the server and cached for a few minutes.
  The API asks the site to drop "events" / "event-{slug}" as soon as an event changes.
*/

const API = (process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1").replace(/\/$/, "");

type Result<T> = { ok: true; data: T } | { ok: false; status: number };

async function getJson<T>(path: string): Promise<Result<T>> {
  try {
    const response = await fetch(`${API}/${path}`, { headers: { Accept: "application/json", "X-Locale": await getLang() } });
    if (!response.ok) return { ok: false, status: response.status };
    return { ok: true, data: (await response.json()) as T };
  } catch {
    return { ok: false, status: 0 };
  }
}

function lifetime(ok: boolean) {
  if (ok) cacheLife("minutes");
  else cacheLife("seconds");
}

/** The top of the Events page: featured, this weekend, closing soon and the kinds that are on. */
export async function getEventFront(): Promise<EventFront | null> {
  "use cache";
  cacheTag("events");
  const result = await getJson<{ data: EventFront }>("public/events/front");
  lifetime(result.ok);
  return result.ok ? result.data.data : null;
}

export async function getEvents(filters: EventFilters & { perPage?: number; business?: string }): Promise<SimplePage<EventCard> | null> {
  "use cache";
  cacheTag("events");
  const query = eventsQuery(filters);
  if (filters.perPage) query.set("per_page", String(filters.perPage));
  if (filters.business) query.set("business", filters.business);
  const result = await getJson<SimplePage<EventCard>>(`public/events?${query}`);
  lifetime(result.ok);
  return result.ok ? result.data : null;
}

/** Events with a spot on the map that aren't over. */
export async function getEventPins(): Promise<EventPin[]> {
  "use cache";
  cacheTag("events");
  const result = await getJson<{ data: EventPin[] }>("public/events/pins");
  lifetime(result.ok);
  return result.ok ? result.data.data : [];
}

export async function getEvent(slug: string): Promise<EventDetail | "not-found" | null> {
  "use cache";
  cacheTag("events", `event-${slug}`);
  const result = await getJson<{ data: EventDetail }>(`public/events/${encodeURIComponent(slug)}`);
  lifetime(result.ok || (!result.ok && result.status === 404));
  if (result.ok) return result.data.data;
  return result.status === 404 ? "not-found" : null;
}

export type { EventKind };
