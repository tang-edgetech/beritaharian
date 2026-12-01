import { ApiError, type MessageResponse } from "@cendol/api-client";
import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useSyncExternalStore } from "react";
import { Platform } from "react-native";
import { msg, t } from "@/i18n";
import { api, errorMessage } from "./api";
import { session } from "./session";
import { getJson, setJson } from "./storage";

/*
  Push notifications (expo-notifications).
  - Breaking news and updates on your own reports, each with its own switch.
  - The device is registered with the API (POST devices) with the reader's sign-in when there is one,
    so report updates reach them; registering again without a sign-in detaches it from the reader.
  - Tapping a notification opens the story, the report or the alert, whether the app was running or not.
  Expo push tokens need an EAS project id (app.json › extra.eas.projectId). Until the app is published
  there is none, so everything here quietly does nothing and the Account screen says so.
*/

export interface PushPrefs {
  /** the reader has seen the "why we ask" screen */
  asked: boolean;
  /** the reader turned notifications on */
  enabled: boolean;
  breaking_news: boolean;
  report_updates: boolean;
}

export interface PushState {
  prefs: PushPrefs;
  /** null when notifications can work; otherwise a plain English sentence saying why not (show it with t()) */
  unavailable: string | null;
  /** the phone's Expo push token once permission is given */
  token: string | null;
  permission: "granted" | "denied" | "undetermined";
  /** false when the API doesn't have the devices endpoint yet */
  serverReady: boolean;
  /** last problem talking to the API, in plain words (show it with t()) */
  problem: string | null;
}

const PREFS_KEY = "cendol.push.prefs";
const DEFAULT_PREFS: PushPrefs = { asked: false, enabled: false, breaking_news: true, report_updates: true };

let state: PushState = { prefs: DEFAULT_PREFS, unavailable: null, token: null, permission: "undetermined", serverReady: true, problem: null };
const listeners = new Set<() => void>();

function update(next: Partial<PushState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export function usePush(): PushState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

function projectId(): string | null {
  const fromConfig = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
  return fromConfig ?? Constants.easConfig?.projectId ?? null;
}

/** Why push can't work here, or null when it can. */
function whyUnavailable(): string | null {
  if (Platform.OS === "web") return msg("Notifications work in the Cendol Satay phone app, not in the browser.");
  if (!Device.isDevice) return msg("Notifications need a real phone, not a simulator.");
  if (!projectId()) return msg("Notifications will work once the app is published.");
  if (Platform.OS === "android" && Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    return msg("Notifications will work once the app is published (Expo Go can't receive them on Android).");
  }
  return null;
}

const platform = (): "ios" | "android" | "web" => (Platform.OS === "ios" ? "ios" : Platform.OS === "android" ? "android" : "web");

async function savePrefs(prefs: PushPrefs) {
  update({ prefs });
  await setJson(PREFS_KEY, prefs);
}

async function permissionStatus(): Promise<PushState["permission"]> {
  try {
    const p = await Notifications.getPermissionsAsync();
    return p.granted ? "granted" : p.canAskAgain ? "undetermined" : "denied";
  } catch {
    return "undetermined";
  }
}

async function fetchToken(ask: boolean): Promise<string | null> {
  let permission = await permissionStatus();
  if (permission !== "granted" && ask) {
    const result = await Notifications.requestPermissionsAsync();
    permission = result.granted ? "granted" : "denied";
  }
  update({ permission });
  if (permission !== "granted") return null;
  try {
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId: projectId() ?? undefined });
    update({ token: data });
    return data;
  } catch {
    update({ problem: msg("We couldn't set up notifications on this phone. Please try again later.") });
    return null;
  }
}

/** Tells the API what this phone wants (or that it wants nothing). A missing endpoint (404) is not an error yet. */
async function syncDevice(): Promise<void> {
  const { token, prefs } = state;
  if (!token) return;
  try {
    if (!prefs.enabled || (!prefs.breaking_news && !prefs.report_updates)) {
      await api.delete<MessageResponse>(`devices/${encodeURIComponent(token)}`);
    } else {
      // the shared client adds the sign-in token when there is one; without it the API detaches the device from the reader
      await api.post("devices", { token, platform: platform(), breaking_news: prefs.breaking_news, report_updates: prefs.report_updates });
    }
    update({ serverReady: true, problem: null });
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 405)) update({ serverReady: false, problem: null });
    else update({ problem: errorMessage(error) });
  }
}

let started = false;

/** Called once at start-up from the root layout. */
export async function initPush() {
  if (started) return;
  started = true;
  const prefs = { ...DEFAULT_PREFS, ...((await getJson<PushPrefs>(PREFS_KEY)) ?? {}) };
  update({ prefs, unavailable: whyUnavailable() });
  if (state.unavailable) return;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
  if (Platform.OS === "android") {
    // eslint-disable-next-line import/namespace -- AndroidImportance is re-exported in a way the linter cannot follow
    const importance = Notifications.AndroidImportance.DEFAULT;
    await Notifications.setNotificationChannelAsync("default", { name: t("News and reports"), importance }).catch(() => undefined);
  }

  if (prefs.enabled) {
    await fetchToken(false);
    await syncDevice();
  }

  // sign-in and sign-out: register again so report updates follow the reader (or stop following them)
  let lastToken = session.get().token;
  session.subscribe(() => {
    const now = session.get().token;
    if (now === lastToken) return;
    lastToken = now;
    if (state.prefs.enabled) void syncDevice();
  });
}

/** The reader said yes on the "why we ask" screen or flipped the main switch on. */
export async function turnOnPush(): Promise<boolean> {
  await savePrefs({ ...state.prefs, asked: true, enabled: true });
  if (state.unavailable) return false;
  const token = await fetchToken(true);
  if (!token) {
    await savePrefs({ ...state.prefs, enabled: false });
    return false;
  }
  await syncDevice();
  return true;
}

export async function turnOffPush() {
  await savePrefs({ ...state.prefs, asked: true, enabled: false });
  if (!state.unavailable) await syncDevice();
}

/** "Not now" on the first-launch screen. */
export async function skipPushIntro() {
  await savePrefs({ ...state.prefs, asked: true });
}

export async function setPushTopic(topic: "breaking_news" | "report_updates", value: boolean) {
  await savePrefs({ ...state.prefs, [topic]: value });
  if (!state.unavailable && state.prefs.enabled) await syncDevice();
}

/** Where a notification should take the reader. */
export function routeForPush(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const d = data as { type?: string; slug?: string; ref?: string };
  if (d.type === "article" && d.slug) return `/news/${encodeURIComponent(d.slug)}`;
  if (d.type === "report" && d.ref) return `/my-reports/${encodeURIComponent(d.ref)}`;
  if (d.type === "alert" && d.ref) return `/alerts/${encodeURIComponent(d.ref)}`;
  return null;
}

/** Opens the right screen when a notification is tapped, while running and from a cold start. Returns a clean-up function. */
export function listenForTaps(): () => void {
  if (Platform.OS === "web") return () => undefined;
  const handled = new Set<string>();
  const open = (response: Notifications.NotificationResponse | null) => {
    if (!response) return;
    const id = response.notification.request.identifier;
    if (handled.has(id)) return;
    handled.add(id);
    const route = routeForPush(response.notification.request.content.data);
    if (route) router.push(route as never);
  };
  // cold start: the tap that opened the app
  void Notifications.getLastNotificationResponseAsync()
    .then(open)
    .catch(() => undefined);
  const subscription = Notifications.addNotificationResponseReceivedListener(open);
  return () => subscription.remove();
}
