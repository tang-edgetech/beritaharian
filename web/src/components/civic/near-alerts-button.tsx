"use client";

import { useT, useTitleCase } from "@/i18n/client";
import { LocateFixed } from "lucide-react";
import { CHECK_IN_EVENT } from "./alert-answers";

/** "I'm Nearby": the reader offers to check active alerts around them. The browser asks for their location; the card then shows. */
export function NearAlertsButton() {
  const t = useT();
  const tc = useTitleCase();
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(CHECK_IN_EVENT))}
      title={t("Tell us if an alert near you is still happening")}
      className="near-alerts-button inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-gula-900 px-5 text-sm font-bold text-gula-900 hover:bg-gula-900 hover:text-coconut dark:border-coconut dark:text-coconut dark:hover:bg-coconut dark:hover:text-gula-900"
    >
      <LocateFixed className="size-4" aria-hidden />
      {tc(t("I'm nearby"))}
    </button>
  );
}
