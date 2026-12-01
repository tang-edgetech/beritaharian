import type { CaptchaConfig, PublicSettings } from "@cendol/api-client";
import { useEffect, useState } from "react";
import { msg } from "@/i18n";
import { api } from "./api";

/*
  Whether the "are you a person" check (Cloudflare Turnstile) is switched on, read once from settings/public.
  When it's off, forms work exactly as before.
*/

let pending: Promise<CaptchaConfig | null> | null = null;
let known: CaptchaConfig | null | undefined;

function loadCaptchaConfig(): Promise<CaptchaConfig | null> {
  if (!pending) {
    pending = api
      .get<{ data: PublicSettings }>("settings/public")
      .then((r) => (known = r.data.captcha ?? null))
      .catch(() => {
        // try again next time; the API says so if a check was needed after all
        pending = null;
        return null;
      });
  }
  return pending;
}

/** The captcha set-up: undefined while loading, null when switched off. */
export function useCaptchaConfig(): CaptchaConfig | null | undefined {
  const [config, setConfig] = useState<CaptchaConfig | null | undefined>(known);
  useEffect(() => {
    let live = true;
    void loadCaptchaConfig().then((c) => {
      if (live) setConfig(c);
    });
    return () => {
      live = false;
    };
  }, []);
  return config;
}

/** English: show it with t(CAPTCHA_MISSING_MESSAGE). */
export const CAPTCHA_MISSING_MESSAGE = msg("Please wait for the “I am human” check to finish (or tick it), then try again.");
