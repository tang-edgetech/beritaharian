import { reportClientError } from "@cendol/api-client";
import Constants from "expo-constants";
import { API_URL } from "@/lib/config";

/*
  Crashes in the app go to the API's error log (and Sentry, when it's on), the same as the website.
  Only the message, stack, screen and app version are sent: never the reader's details.
*/
const release = Constants.expoConfig?.version ?? null;

export function reportError(error: unknown, screen?: string | null) {
  if (__DEV__) return;
  reportClientError(error, { baseUrl: API_URL, source: "mobile", release, path: screen ?? null });
}

type GlobalHandler = (error: unknown, isFatal?: boolean) => void;
type ErrorUtilsLike = { getGlobalHandler: () => GlobalHandler; setGlobalHandler: (handler: GlobalHandler) => void };

/** Catches crashes outside React (timers, event handlers) on phones, then lets React Native carry on as normal. */
export function installCrashReporter() {
  const errorUtils = (globalThis as { ErrorUtils?: ErrorUtilsLike }).ErrorUtils;
  if (!errorUtils || __DEV__) return;
  const previous = errorUtils.getGlobalHandler();
  errorUtils.setGlobalHandler((error, isFatal) => {
    reportError(error);
    previous(error, isFatal);
  });
}
