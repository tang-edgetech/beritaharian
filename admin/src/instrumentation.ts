import type { Instrumentation } from "next";
import { reportClientError } from "@cendol/api-client";

/** Server-side crashes while rendering a page go to the API's error log too (production only). */
export const onRequestError: Instrumentation.onRequestError = (error, request) => {
  if (process.env.NODE_ENV !== "production") return;
  reportClientError(error, {
    baseUrl: process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1",
    source: "admin",
    release: process.env.NEXT_PUBLIC_RELEASE ?? null,
    path: request.path,
  });
};
