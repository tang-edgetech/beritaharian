"use client";

import { reportClientError } from "@cendol/api-client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/** Shown when an admin page crashes. The error is sent to the API's error log. */
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const path = usePathname();
  useEffect(() => {
    reportClientError(error, { baseUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1", source: "admin", release: process.env.NEXT_PUBLIC_RELEASE ?? null, path });
  }, [error, path]);

  return (
    <div className="page-error mx-auto flex max-w-xl flex-col items-start gap-4 p-8">
      <h1 className="page-error-title text-2xl font-bold">Something Went Wrong on This Page</h1>
      <p className="page-error-text text-muted-foreground">It has been logged for the team. Try again, or go back to the dashboard. Nothing you saved before this was lost.</p>
      <div className="flex gap-2">
        <Button onClick={reset}>Try Again</Button>
        <Button variant="outline" asChild>
          <a href="/dashboard">Dashboard</a>
        </Button>
      </div>
    </div>
  );
}
