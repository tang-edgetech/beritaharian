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
