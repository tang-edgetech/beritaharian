export interface TurnstileProps {
  siteKey: string;
  /** Short name of the form for Cloudflare's analytics (letters, numbers, - and _). */
  action?: string;
  /** Called with the passed token, or null when it expires or fails. */
  onToken: (token: string | null) => void;
  /** Bump this number for a fresh check (a token only works once). */
  resetSignal?: number;
}

export const TURNSTILE_SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
