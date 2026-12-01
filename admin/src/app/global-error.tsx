"use client";

import { reportClientError } from "@cendol/api-client";
import { useEffect } from "react";
import "./globals.css";

/** Last resort when the admin fails to load at all. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportClientError(error, { baseUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1", source: "admin", release: process.env.NEXT_PUBLIC_RELEASE ?? null, path: window.location.pathname });
  }, [error]);

  return (
    <html lang="en">
      <body className="admin-app global-error flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="text-2xl font-bold">The admin couldn&apos;t load</h1>
        <p className="text-muted-foreground">It has been logged for the team. Please try again in a minute.</p>
        <button type="button" onClick={reset} className="global-error-retry rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground">
          Try again
        </button>
      </body>
    </html>
  );
}
