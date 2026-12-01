import { Platform } from "react-native";
import { currentLang, localePath } from "@/i18n";

/** The same Laravel API the website uses. See .env.example. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "http://127.0.0.1:8000/api/v1").replace(/\/$/, "");

/** The public website, for share links. */
export const SITE_URL = (process.env.EXPO_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");

const apiOrigin = (() => {
  const match = /^(https?:\/\/[^/]+)/i.exec(API_URL);
  return match ? match[1] : "";
})();

/**
 * Photos come back with the address the API knows itself by (often http://localhost:8000).
 * A phone on Wi-Fi can't open "localhost", so point those at the same host the app uses for the API.
 */
export function mediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (!apiOrigin) return url;
  return url.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i, apiOrigin);
}

/** Address of a page on the public site (for sharing), in the app's language (/ms/... for Bahasa Melayu, /zh/... for Chinese), or null when no site is configured. */
export function siteLink(path: string): string | null {
  return SITE_URL ? `${SITE_URL}${localePath(currentLang(), path)}` : null;
}

export const isWeb = Platform.OS === "web";
