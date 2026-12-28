"use client";

import { reportClientError } from "@cendol/api-client";
import { useEffect } from "react";
import "./globals.css";

/** Last resort when the whole site fails to load: a plain page that still works, and the error goes to our log. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportClientError(error, { baseUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1", source: "web", release: process.env.NEXT_PUBLIC_RELEASE ?? null, path: window.location.pathname });
  }, [error]);

  return (
    <html lang="en" className="dark">
      <body className="site-body global-error flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="page-heading">Cendol Satay is having a moment</h1>
        <p className="page-lead">Something went wrong loading the site. We&apos;ve been told. Please try again in a minute.</p>
        <button type="button" onClick={reset} className="global-error-retry inline-flex h-11 items-center rounded-full bg-gula-900 px-5 font-bold text-coconut dark:bg-marigold-400 dark:text-gula-900">
          Try again
        </button>
      </body>
    </html>
  );
}
