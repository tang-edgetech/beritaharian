import { msg } from "@/i18n/translate";
import { readerApi } from "@/lib/auth";
import { currentPosition } from "@/lib/location";
import type { AlertReactions, AlertReactionStatus } from "@cendol/api-client";
import { CircleCheckBig, TrendingUp, TriangleAlert, type LucideIcon } from "lucide-react";

/** What a reader can say they see at an alert, on its page and on the "Is this still happening?" card. */
export const ANSWERS: Record<AlertReactionStatus, { label: string; icon: LucideIcon; on: string }> = {
  still_there: { label: msg("Still There"), icon: TriangleAlert, on: "is-on border-marigold-500 bg-marigold-50 text-gula-900 dark:bg-gula-900 dark:text-marigold-100" },
  getting_worse: { label: msg("Getting Worse"), icon: TrendingUp, on: "is-on border-satay-500 bg-satay-50 text-satay-900 dark:bg-satay-950 dark:text-satay-100" },
  cleared: { label: msg("No Longer There"), icon: CircleCheckBig, on: "is-on border-pandan-600 bg-pandan-50 text-pandan-900 dark:bg-pandan-950 dark:text-pandan-100" },
};

/**
 * Sends a signed-in reader's answer, with their position when they allow it: from close by, "still there" keeps the alert
 * up longer. The API only uses the position to see how near they are. null takes the answer back.
 */
export async function answerAlert(ref: string, status: AlertReactionStatus | null) {
  const at = status ? await currentPosition() : null;
  return readerApi.put<{ message: string; data: AlertReactions }>(`me/alerts/${encodeURIComponent(ref)}/reactions/status`, { status, lat: at?.latitude ?? null, lng: at?.longitude ?? null });
}

/** Asks the check-in card (alert-check-in.tsx) to look around the reader now. */
export const CHECK_IN_EVENT = "cs-alert-check-in";
