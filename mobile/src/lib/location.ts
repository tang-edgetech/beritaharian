import * as Location from "expo-location";
import { t } from "@/i18n";

export interface Point {
  latitude: number;
  longitude: number;
}

export type LocateResult = { ok: true; point: Point } | { ok: false; message: string };

/**
 * The phone's position, asking for permission first if needed.
 * The position is only used for the API query that sorts by distance (as on the website);
 * it is never stored or put in a link.
 */
export async function locateMe(precise = false): Promise<LocateResult> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== "granted") {
      return { ok: false, message: t("Location is turned off for Cendol Satay. You can allow it in your phone's settings.") };
    }
    const position = await Location.getCurrentPositionAsync({ accuracy: precise ? Location.Accuracy.High : Location.Accuracy.Balanced });
    return {
      ok: true,
      point: { latitude: Math.round(position.coords.latitude * 1e6) / 1e6, longitude: Math.round(position.coords.longitude * 1e6) / 1e6 },
    };
  } catch {
    return { ok: false, message: t("We couldn't find where you are. Check that location is on, or try again outside.") };
  }
}

/** Whether the app may already read the location, without asking the reader anything. */
export async function locationAllowed(): Promise<boolean> {
  try {
    return (await Location.getForegroundPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

export type NearbyResult = { ok: true; point: Point } | { ok: false; message: string; /** only the phone's settings can allow it now */ settings: boolean };

const RECENT_MS = 5 * 60_000;
const roughly = (degrees: number) => Number(degrees.toFixed(3));

/**
 * Where the reader is to about 100 metres, for "is there an alert near me?". A position from the last few minutes will do.
 * It goes only into that API call and is never stored. With `ask` false the phone shows no question at all.
 */
export async function locateNearby(ask: boolean): Promise<NearbyResult> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const permission = ask ? await Location.requestForegroundPermissionsAsync() : await Location.getForegroundPermissionsAsync();
    if (!permission.granted) {
      return { ok: false, settings: !permission.canAskAgain, message: t("Location is turned off for Cendol Satay. You can allow it in your phone's settings.") };
    }
    const recent = await Location.getLastKnownPositionAsync({ maxAge: RECENT_MS, requiredAccuracy: 500 }).catch(() => null);
    // indoors a position can take very long; mayShowUserSettingsDialog: Android's own "turn on location" question
    const position =
      recent ??
      (await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced, mayShowUserSettingsDialog: ask }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("no position in time")), 15_000);
        }),
      ]));
    return { ok: true, point: { latitude: roughly(position.coords.latitude), longitude: roughly(position.coords.longitude) } };
  } catch {
    return { ok: false, settings: false, message: t("We couldn't find where you are. Check that location is on, or try again outside.") };
  } finally {
    clearTimeout(timer);
  }
}
