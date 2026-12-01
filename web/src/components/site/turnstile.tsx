"use client";

import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import { useCaptchaConfig } from "@/lib/captcha";
import { Loader2, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";

/*
  Cloudflare Turnstile, the "are you a person" check on sign-up, forgotten password, reports and new places.
  The script is loaded once for the whole site and each widget is rendered explicitly into its own box.
  A token only works once, so forms call reset() after every attempt (passed or failed).
*/

const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

interface TurnstileOptions {
  sitekey: string;
  action?: string;
  theme?: "auto" | "light" | "dark";
  size?: "normal" | "flexible" | "compact";
  language?: string;
  callback?: (token: string) => void;
  "expired-callback"?: () => void;
  "error-callback"?: () => void;
  "timeout-callback"?: () => void;
}

interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileOptions) => string | undefined;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let scriptPromise: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!scriptPromise) {
    scriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = SCRIPT_URL;
      script.async = true;
      script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("Turnstile missing")));
      script.onerror = () => {
        scriptPromise = null;
        script.remove();
        reject(new Error("Turnstile failed to load"));
      };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

export interface TurnstileProps {
  siteKey: string;
  /** Short name of the form, shown in Cloudflare's analytics (letters, numbers, - and _). */
  action?: string;
  theme?: "auto" | "light" | "dark";
  /** Called with the passed token, or null when it expires or fails. */
  onToken: (token: string | null) => void;
  /** Bump this number to get a fresh check (tokens work once). Clear your own copy of the token too. */
  resetSignal?: number;
  label?: string;
  className?: string;
}

export function Turnstile({ siteKey, action, theme = "auto", onToken, resetSignal = 0, label, className }: TurnstileProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const widgetRef = useRef<string | null>(null);
  const onTokenRef = useRef(onToken);
  const labelId = useId();
  const t = useT();
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    onTokenRef.current = onToken;
  }, [onToken]);

  useEffect(() => {
    let live = true;
    loadTurnstile()
      .then((turnstile) => {
        if (!live || !boxRef.current) return;
        widgetRef.current =
          turnstile.render(boxRef.current, {
            sitekey: siteKey,
            action,
            theme,
            size: "flexible",
            callback: (token) => onTokenRef.current(token),
            "expired-callback": () => onTokenRef.current(null),
            "timeout-callback": () => onTokenRef.current(null),
            "error-callback": () => onTokenRef.current(null),
          }) ?? null;
        setState("ready");
      })
      .catch(() => {
        if (live) setState("failed");
      });
    return () => {
      live = false;
      if (widgetRef.current && window.turnstile) window.turnstile.remove(widgetRef.current);
      widgetRef.current = null;
    };
  }, [siteKey, action, theme]);

  useEffect(() => {
    if (resetSignal > 0 && widgetRef.current && window.turnstile) {
      window.turnstile.reset(widgetRef.current);
    }
  }, [resetSignal]);

  return (
    <div className={`turnstile-check flex flex-col gap-1.5 ${className ?? ""}`} role="group" aria-labelledby={labelId}>
      <span id={labelId} className="inline-flex items-center gap-1.5 text-sm font-semibold text-gula-900 dark:text-coconut">
        <ShieldCheck className="size-4" aria-hidden />
        {label ?? t("Quick check that you're a person")}
      </span>
      {state === "loading" ? (
        <span className="turnstile-loading inline-flex items-center gap-2 text-sm text-santan-500">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          {t("Loading the check…")}
        </span>
      ) : null}
      {state === "failed" ? (
        <p className="turnstile-failed text-sm text-red-700 dark:text-red-400" role="alert">
          {t("The check didn't load. Please check your connection, then refresh the page.")}
        </p>
      ) : null}
      <div ref={boxRef} className="turnstile-box min-h-[65px] w-full max-w-sm empty:min-h-0" />
    </div>
  );
}

/**
 * Everything a form needs for the check: the widget (null when switched off), the token to send,
 * whether it's still missing, and reset() to call after each submit attempt.
 */
export function useCaptcha(action: string): {
  enabled: boolean;
  widget: ReactNode;
  token: string | null;
  missing: boolean;
  fields: { captcha_token?: string };
  reset: () => void;
} {
  const config = useCaptchaConfig();
  const [token, setToken] = useState<string | null>(null);
  const [resetSignal, setResetSignal] = useState(0);
  const reset = useCallback(() => {
    setToken(null);
    setResetSignal((n) => n + 1);
  }, []);
  const enabled = Boolean(config);
  return {
    enabled,
    widget: config ? <Turnstile siteKey={config.site_key} action={action} onToken={setToken} resetSignal={resetSignal} /> : null,
    token,
    missing: enabled && !token,
    fields: token ? { captcha_token: token } : {},
    reset,
  };
}

/** Shown in the reader's language with t(CAPTCHA_MISSING_MESSAGE). */
export const CAPTCHA_MISSING_MESSAGE = msg("Please wait for the “I am human” check to finish (or tick it), then try again.");
