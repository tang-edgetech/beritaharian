import type { AlertState, IncidentSeverity, IncidentStatus } from "@cendol/api-client";
import { palette } from "./theme";

/* Dates, distances and plain-word labels, the same as the website's lib/format.ts and alert-links.ts. */

const timeZone = "Asia/Kuala_Lumpur";

function safeFormat(options: Intl.DateTimeFormatOptions) {
  try {
    return new Intl.DateTimeFormat("en-MY", { ...options, timeZone });
  } catch {
    return new Intl.DateTimeFormat("en", options);
  }
}

const longDate = safeFormat({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
const shortDate = safeFormat({ day: "numeric", month: "short", year: "numeric" });
const dateTime = safeFormat({ day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

export const formatLongDate = (value: string | null | undefined) => (value ? longDate.format(new Date(value)) : "");
export const formatDate = (value: string | null | undefined) => (value ? shortDate.format(new Date(value)) : "");
export const formatDateTime = (value: string | null | undefined) => (value ? dateTime.format(new Date(value)) : "");

/** "5 min ago", "3 h ago", then the date. */
export function timeAgo(value: string | null | undefined): string {
  if (!value) return "";
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.round(minutes / 60)} h ago`;
  return formatDate(value);
}

/** "120 m away", "2.4 km away" (same rule as packages/map). */
export function distanceLabel(metres: number | null | undefined): string | null {
  if (metres === null || metres === undefined) return null;
  if (metres < 1000) return `${Math.max(10, Math.round(metres / 10) * 10)} m away`;
  return `${(metres / 1000).toFixed(metres < 10000 ? 1 : 0)} km away`;
}

/** "2.4 MB" */
export function fileSize(bytes: number | null | undefined): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export const ratingText = (avg: number, count: number) => (count ? `${avg.toFixed(1)} from ${count} ${count === 1 ? "review" : "reviews"}` : "No reviews yet");

export const SEVERITY: Record<IncidentSeverity, { label: string; bg: string; fg: string }> = {
  low: { label: "Low", bg: palette.santan[100], fg: palette.santan[700] },
  medium: { label: "Medium", bg: palette.marigold[100], fg: palette.marigold[800] },
  high: { label: "High", bg: palette.satay[500], fg: palette.white },
  critical: { label: "Critical", bg: palette.red[700], fg: palette.white },
};

export const ALERT_STATE: Record<AlertState, { label: string; bg: string; fg: string }> = {
  active: { label: "Active", bg: palette.red[50], fg: palette.red[800] },
  resolved: { label: "Resolved", bg: palette.pandan[100], fg: palette.pandan[800] },
};

/** Colour for the reader's own report status (the words come from the API). */
export function reportStatusTone(status: IncidentStatus): { bg: string; fg: string } {
  switch (status) {
    case "needs_info":
      return { bg: palette.marigold[100], fg: palette.marigold[900] };
    case "verified":
    case "closed":
      return { bg: palette.pandan[100], fg: palette.pandan[800] };
    case "rejected":
    case "unconfirmed":
    case "withdrawn":
      return { bg: palette.santan[200], fg: palette.santan[700] };
    default:
      return { bg: palette.gula[100], fg: palette.gula[800] };
  }
}

/** Where a report is on the progress line: 0 sent, 1 being checked, 2 decided. */
export function reportStep(status: IncidentStatus): number {
  if (status === "new" || status === "needs_info") return 0;
  if (status === "investigating") return 1;
  return 2;
}

/** Melaka with a margin: the same box the API checks. */
export const insideMelaka = (lat: number, lng: number) => lat >= 1.85 && lat <= 2.6 && lng >= 101.9 && lng <= 102.7;

/** Where the map opens when nothing else is known (Melaka Tengah). */
export const MELAKA_CENTER = { latitude: 2.196, longitude: 102.248, zoom: 13 } as const;

/**
 * "2026-12-01T10:14:00+08:00": the phone's local time with its offset.
 * Sent as occurred_at because the API currently reads the clock time and ignores a "Z" (UTC) suffix.
 */
export function localIso(date: Date): string {
  const pad = (n: number) => String(Math.trunc(Math.abs(n))).padStart(2, "0");
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? "+" : "-";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}${sign}${pad(offset / 60)}:${pad(offset % 60)}`;
}
