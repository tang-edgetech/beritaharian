import type { AlertCard, AlertReactions, AlertReactionStatus } from "@cendol/api-client";
import { useSyncExternalStore } from "react";
import { t } from "@/i18n";
import { api } from "./api";
import { locateNearby, locationAllowed } from "./location";
import { getJson, setJson } from "./storage";

/*
  "Is this still happening?": active alerts close to the reader (GET public/alerts/nearby), like the website's check-in card.
  Alerts such as floods end by themselves after a day; "still there" from someone nearby keeps them up longer.
  Only the times we asked are kept on the phone, never where the reader was.
*/

const ASKED_KEY = "cendol.alerts.asked";
/** The same alert is asked about again after this long. */
const ASK_AGAIN_MS = 6 * 3_600_000;
/** The app looks around by itself at most once per this long. */
const LOOK_AGAIN_MS = 10 * 60_000;

export interface CheckInState {
  looking: boolean;
  /** nearest first; the card asks about the first one */
  alerts: AlertCard[];
  /** why there is nothing to ask, in plain words, after the reader tapped "I'm Nearby" */
  note: { text: string; settings: boolean } | null;
}

const NOTHING: CheckInState = { looking: false, alerts: [], note: null };
let state = NOTHING;
/** Goes up with every look, so a slow older one can't replace a newer answer. */
let run = 0;
const listeners = new Set<() => void>();

function show(next: CheckInState) {
  state = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const snapshot = () => state;

export const useCheckIn = (): CheckInState => useSyncExternalStore(subscribe, snapshot, snapshot);

const asked = async () => (await getJson<Record<string, number>>(ASKED_KEY)) ?? {};

/** Notes that the reader was asked about this alert now, and forgets the ones older than ASK_AGAIN_MS. */
export async function rememberAsked(key: string) {
  const now = Date.now();
  const kept = Object.entries(await asked()).filter(([, at]) => now - at < ASK_AGAIN_MS);
  await setJson(ASKED_KEY, { ...Object.fromEntries(kept), [key]: now });
}

/**
 * Looks for active alerts around the reader.
 * byHand ("I'm Nearby"): asks for the location if needed and always says how it went.
 * Otherwise: only when the location is already allowed, not too often, and silent unless there is something new to ask.
 */
export async function lookAround(byHand: boolean) {
  if (!byHand && (state.looking || state.alerts.length || state.note)) return;
  const mine = ++run;
  const current = () => mine === run;
  if (byHand) {
    show({ ...NOTHING, looking: true });
  } else {
    if (Date.now() - ((await asked()).looked ?? 0) < LOOK_AGAIN_MS || !(await locationAllowed())) return;
  }

  const here = await locateNearby(byHand);
  if (!current()) return;
  if (!here.ok) {
    if (byHand) show({ ...NOTHING, note: { text: here.message, settings: here.settings } });
    return;
  }
  try {
    await rememberAsked("looked");
    const { data } = await api.get<{ data: AlertCard[] }>("public/alerts/nearby", { lat: here.point.latitude, lng: here.point.longitude });
    const before = await asked();
    if (!current()) return;
    const alerts = byHand ? data : data.filter((a) => Date.now() - (before[a.ref] ?? 0) >= ASK_AGAIN_MS);
    if (alerts.length) show({ ...NOTHING, alerts });
    else if (byHand) show({ ...NOTHING, note: { text: t("There are no active alerts close to you right now."), settings: false } });
  } catch {
    if (byHand && current()) show({ ...NOTHING, note: { text: t("We couldn't check for alerts near you. Please try again in a minute."), settings: false } });
  }
}

/** The reader closed the card, or answered on the alert's own page: go on to the next alert, if any. */
export function doneAsking(ref?: string) {
  const alerts = ref ? state.alerts.filter((a) => a.ref !== ref) : state.alerts.slice(1);
  if (ref && alerts.length === state.alerts.length) return;
  show({ ...NOTHING, alerts });
}

/**
 * Sends a signed-in reader's answer, with their position when they allow it: from close by, "still there" keeps the
 * alert up longer. The API only uses the position to see how near they are. null takes the answer back.
 */
export async function answerAlert(ref: string, status: AlertReactionStatus | null) {
  const here = status ? await locateNearby(true) : null;
  const at = here?.ok ? here.point : null;
  const result = await api.put<{ message: string; data: AlertReactions }>(`me/alerts/${encodeURIComponent(ref)}/reactions/status`, { status, lat: at?.latitude ?? null, lng: at?.longitude ?? null });
  if (status) await rememberAsked(ref);
  return result;
}
