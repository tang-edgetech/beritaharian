"use client";

import type { CaptchaConfig, PublicSettings } from "@cendol/api-client";
import { useEffect, useState } from "react";
import { readerApi } from "./auth";

/*
  Whether the "are you a person" check is switched on, read once per page load from settings/public.
  When it's off (no keys on the API), forms work exactly as before.
*/

let pending: Promise<CaptchaConfig | null> | null = null;
let known: CaptchaConfig | null | undefined;

function loadCaptchaConfig(): Promise<CaptchaConfig | null> {
  if (!pending) {
    pending = readerApi
      .get<{ data: PublicSettings }>("settings/public")
      .then((r) => (known = r.data.captcha ?? null))
      .catch(() => {
        // try again next time; the API tells the reader if a check was needed after all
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
