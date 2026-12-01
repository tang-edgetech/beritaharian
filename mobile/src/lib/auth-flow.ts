import type { AuthResult } from "@cendol/api-client";
import { router, type Href } from "expo-router";
import { nextStepAfter } from "./session";

/**
 * After the API answers a sign-in, sign-up or code step: go to the code screen,
 * or (when signed in) close the sign-in screens and open where the reader was heading.
 */
export function continueAfter(result: AuthResult) {
  const next = nextStepAfter(result);
  if (next === "/verify" || next === "/two-factor") {
    router.replace(next as Href);
    return;
  }
  if (router.canDismiss()) router.dismissAll();
  router.navigate(next as Href);
}
