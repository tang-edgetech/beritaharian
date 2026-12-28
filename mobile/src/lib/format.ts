import type { AlertCard, AlertState, IncidentSeverity, IncidentStatus } from "@cendol/api-client";
import { currentLang, intlLocale, msg, t, type Lang } from "@/i18n";
import { palette } from "./theme";

/*
  Dates, distances and plain-word labels, the same as the website's lib/format.ts and alert-links.ts.
  Text comes out in the app's language; labels kept in constants are English (msg) and shown with t(label).
*/

const timeZone = "Asia/Kuala_Lumpur";

function safeFormat(lang: Lang, options: Intl.DateTimeFormatOptions) {
  try {
    return new Intl.DateTimeFormat(intlLocale(lang), { ...options, timeZone });
  } catch {
    return new Intl.DateTimeFormat(lang, options);
  }
}

type DateStyle = "long" | "short" | "dateTime";
const STYLES: Record<DateStyle, Intl.DateTimeFormatOptions> = {
  long: { weekday: "long", day: "numeric", month: "long", year: "numeric" },
  short: { day: "numeric", month: "short", year: "numeric" },
  dateTime: { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" },
};
const formatters = new Map<string, Intl.DateTimeFormat>();

/** A date in the app's language (ms-MY for Bahasa Melayu, zh-Hans-MY for Chinese), or in the language given. */
function formatIn(style: DateStyle, value: string | null | undefined, lang: Lang = currentLang()): string {
  if (!value) return "";
  const key = `${lang}|${style}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = safeFormat(lang, STYLES[style]);
    formatters.set(key, formatter);
  }
  return formatter.format(new Date(value));
}

export const formatLongDate = (value: string | null | undefined, lang?: Lang) => formatIn("long", value, lang);
export const formatDate = (value: string | null | undefined, lang?: Lang) => formatIn("short", value, lang);
export const formatDateTime = (value: string | null | undefined, lang?: Lang) => formatIn("dateTime", value, lang);

/** "5 min ago", "3 h ago", then the date, in the app's language. */
export function timeAgo(value: string | null | undefined): string {
  if (!value) return "";
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 1) return t("Just now");
  if (minutes < 60) return t("{count} min ago", { count: minutes });
  if (minutes < 24 * 60) return t("{count} h ago", { count: Math.round(minutes / 60) });
  return formatDate(value);
}

/** "120 m away", "2.4 km away" (same rule as packages/map). */
export function distanceLabel(metres: number | null | undefined): string | null {
  if (metres === null || metres === undefined) return null;
  if (metres < 1000) return t("{distance} m away", { distance: Math.max(10, Math.round(metres / 10) * 10) });
  return t("{distance} km away", { distance: (metres / 1000).toFixed(metres < 10000 ? 1 : 0) });
}

/** "2.4 MB" */
export function fileSize(bytes: number | null | undefined): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function ratingText(avg: number, count: number): string {
  if (!count) return t("No reviews yet");
  const vars = { rating: avg.toFixed(1), count };
  return count === 1 ? t("{rating} from {count} review", vars) : t("{rating} from {count} reviews", vars);
}

export const SEVERITY: Record<IncidentSeverity, { label: string; bg: string; fg: string }> = {
  low: { label: msg("Low"), bg: palette.santan[100], fg: palette.santan[700] },
  medium: { label: msg("Medium"), bg: palette.marigold[100], fg: palette.marigold[800] },
  high: { label: msg("High"), bg: palette.satay[500], fg: palette.white },
  critical: { label: msg("Critical"), bg: palette.red[700], fg: palette.white },
};

export const ALERT_STATE: Record<AlertState, { label: string; bg: string; fg: string }> = {
  active: { label: msg("Active"), bg: palette.red[50], fg: palette.red[800] },
  resolved: { label: msg("Resolved"), bg: palette.pandan[100], fg: palette.pandan[800] },
};

/** Ended by itself: nobody nearby confirmed it any more. Not the same as someone checking that it's over. */
export const ALERT_ENDED = { label: msg("Ended"), bg: palette.santan[200], fg: palette.santan[800] };

export const alertStateLook = (alert: Pick<AlertCard, "state" | "expired">) => (alert.state === "resolved" && alert.expired ? ALERT_ENDED : ALERT_STATE[alert.state]);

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
