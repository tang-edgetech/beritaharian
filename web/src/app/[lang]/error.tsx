"use client";

import { reportClientError } from "@cendol/api-client";
import Link from "@/components/site/link";
import { usePathname } from "@/i18n/navigation";
import { useT, useTitleCase } from "@/i18n/client";
import { useEffect } from "react";

/** Shown when part of a page crashes. The header and footer stay, and the error is sent to our log. */
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const path = usePathname();
  const t = useT();
  const tc = useTitleCase();
  useEffect(() => {
    reportClientError(error, { baseUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1", source: "web", release: process.env.NEXT_PUBLIC_RELEASE ?? null, path });
  }, [error, path]);

  return (
    <div className="page-error site-container flex flex-col items-start gap-4 py-16">
      <h1 className="page-heading">{t("Something went wrong on this page")}</h1>
      <p className="page-lead">{t("We've been told about it. Please try again, or head back to today's news.")}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={reset} className="page-error-retry inline-flex h-11 items-center rounded-full bg-gula-900 px-5 font-bold text-coconut dark:bg-marigold-400 dark:text-gula-900">
          {tc(t("Try again"))}
        </button>
        <Link href="/" className="inline-flex h-11 items-center rounded-full border border-santan-300 px-5 font-bold dark:border-santan-700">
          {tc(t("Today's news"))}
        </Link>
      </div>
    </div>
  );
}
