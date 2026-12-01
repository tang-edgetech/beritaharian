import { reportClientError } from "@cendol/api-client";

/*
  Runs once in the browser before the app starts: reports crashes that no error page catches
  (event handlers, timers, failed promises) to the API's error log.
*/
const options = { baseUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1", source: "admin" as const, release: process.env.NEXT_PUBLIC_RELEASE ?? null };

if (process.env.NODE_ENV === "production") {
  window.addEventListener("error", (event) => reportClientError(event.error ?? event.message, { ...options, path: window.location.pathname }));
  window.addEventListener("unhandledrejection", (event) => reportClientError(event.reason, { ...options, path: window.location.pathname }));
}
