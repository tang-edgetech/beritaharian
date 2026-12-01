import * as Device from "expo-device";
import { Platform } from "react-native";

function label(): string {
  if (Platform.OS === "web") return "web";
  if (Platform.OS === "ios") return Device.modelName?.startsWith("iPad") ? "iPad" : "iPhone";
  return Device.modelName ?? "Android";
}

/** e.g. "Cendol Satay app (iPhone)": sent as device_name when signing in. */
export const device = { name: `Cendol Satay app (${label()})` };
