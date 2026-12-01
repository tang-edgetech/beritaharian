import { ApiError, createApiClient, type ApiErrorBody } from "@cendol/api-client";
import { Platform } from "react-native";
import { currentLang, t } from "@/i18n";
import { API_URL } from "./config";
import { session } from "./session";

/** The shared typed client (packages/api-client), signed in as the reader when there is one. */
export const api = createApiClient({
  baseUrl: API_URL,
  getToken: () => session.requestToken(),
  onUnauthenticated: () => session.clear(),
  getLocale: () => currentLang(),
  translate: (english) => t(english),
});

/** Headers for the few requests sent without the shared client: language and sign-in. */
function rawHeaders(): Record<string, string> {
  const token = session.requestToken();
  return { Accept: "application/json", "X-Locale": currentLang(), ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}

const offline = (): ApiErrorBody => ({ message: t("We can't reach the server. Please check your connection and try again."), code: "NETWORK_ERROR" });
const serverTrouble = (): ApiErrorBody => ({ message: t("Something went wrong on our side. Please try again in a moment."), code: "SERVER_ERROR" });

/** A file chosen on the phone (camera, gallery or files) waiting to be sent. */
export interface LocalFile {
  uri: string;
  name: string;
  mimeType: string;
  size: number | null;
  kind: "image" | "video" | "audio" | "document";
  /** in a web browser, the picked File itself */
  file?: Blob;
}

/**
 * Sends a form with files (multipart), with the same field names as the website
 * (files[0], files[1]… and "1"/"0" for yes/no). The shared client's upload() only takes browser Blobs,
 * so on a phone files are passed as { uri, name, type } the way React Native's FormData expects.
 */
export async function uploadForm<T>(path: string, fields: Record<string, string | number | boolean | null | undefined>, files: LocalFile[] = []): Promise<T> {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value === null || value === undefined) continue;
    form.append(key, typeof value === "boolean" ? (value ? "1" : "0") : String(value));
  }
  for (const [i, file] of files.entries()) {
    if (Platform.OS === "web") {
      const blob: Blob = file.file ?? (await fetch(file.uri).then((r) => r.blob()));
      form.append(`files[${i}]`, blob, file.name);
    } else {
      // React Native reads the file from its uri when sending
      form.append(`files[${i}]`, { uri: file.uri, name: file.name, type: file.mimeType } as unknown as Blob);
    }
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}/${path.replace(/^\//, "")}`, {
      method: "POST",
      headers: rawHeaders(),
      body: form,
    });
  } catch {
    throw new ApiError(0, offline());
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401) session.clear();
    throw new ApiError(response.status, data && typeof data.message === "string" ? data : serverTrouble());
  }
  return data as T;
}

/** Small counters (views, contact taps, sponsored clicks). Fire and forget, like the website. */
export function ping(path: string) {
  void fetch(`${API_URL}/${path.replace(/^\//, "")}`, { method: "POST", headers: { Accept: "application/json", "X-Locale": currentLang() } }).catch(() => undefined);
}

/** The plain-words message from the API, ready to show. */
export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : t("That didn't work. Please try again.");
}

/** Field errors from the API, first message per field. */
export function fieldErrors(error: unknown): Record<string, string> {
  return error instanceof ApiError ? Object.fromEntries(Object.entries(error.errors).map(([k, m]) => [k, m[0]])) : {};
}

export const isNotFound = (error: unknown) => error instanceof ApiError && error.status === 404;

/**
 * Fetches a text file the API sends as a download (e.g. the reader's data as JSON), with the sign-in token,
 * and the file name the server gave it. Read as text so it works the same on a phone and in a browser.
 */
export async function downloadText(path: string, fallbackName: string): Promise<{ text: string; filename: string }> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/${path.replace(/^\//, "")}`, {
      headers: rawHeaders(),
    });
  } catch {
    throw new ApiError(0, offline());
  }
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    if (response.status === 401) session.clear();
    throw new ApiError(response.status, data && typeof data.message === "string" ? data : serverTrouble());
  }
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
  // keep the name safe to use as a file on the phone
  const filename = (match ? decodeURIComponent(match[1]) : fallbackName).replace(/[^\w.-]+/g, "-");
  return { text: await response.text(), filename };
}

let savedLanguage: string | null = null;

/**
 * Saves the language shown in the app on the reader's account (PUT account/language), so their emails and
 * push notifications follow it. Sent once after signing in and again whenever the language changes.
 */
export async function saveAccountLanguage(lang: string): Promise<void> {
  const token = session.get().token;
  const key = token ? `${token}|${lang}` : null;
  if (!key || key === savedLanguage) return;
  savedLanguage = key;
  try {
    await api.put("account/language", { locale: lang });
  } catch {
    // try again next time the app starts or the language changes
    savedLanguage = null;
  }
}
