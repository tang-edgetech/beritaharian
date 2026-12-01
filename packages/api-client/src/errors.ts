import type { ClientErrorInput } from "./types";

/*
  Sends crashes from the website, admin and app to POST /client-errors, where the API logs them
  (and passes them to Sentry when it's switched on). Never throws, sends at most a few per page,
  and drops query strings so search words or tokens in the address never leave the browser.
*/

const MAX_PER_PAGE = 5;
let sent = 0;
const seen = new Set<string>();

/** Noise from browser extensions and harmless browser quirks; not worth an alert. */
const IGNORED = [/ResizeObserver loop/i, /^Script error\.?$/i, /extension:\/\//i, /AbortError/i, /NEXT_(REDIRECT|NOT_FOUND|HTTP_ERROR_FALLBACK)/];

export interface ReportErrorOptions {
  baseUrl: string;
  source: ClientErrorInput["source"];
  release?: string | null;
}

export function describeError(error: unknown): { message: string; stack: string | null; digest: string | null } {
  if (error instanceof Error) {
    const digest = (error as Error & { digest?: unknown }).digest;
    return { message: `${error.name}: ${error.message}`, stack: error.stack ?? null, digest: typeof digest === "string" ? digest : null };
  }
  return { message: typeof error === "string" ? error : "Unknown error", stack: null, digest: null };
}

export function reportClientError(error: unknown, options: ReportErrorOptions & { path?: string | null }): void {
  try {
    const { message, stack, digest } = describeError(error);
    if (IGNORED.some((pattern) => pattern.test(message) || (stack ? pattern.test(stack) : false))) return;
    const key = `${message}|${digest ?? ""}`;
    if (seen.has(key) || sent >= MAX_PER_PAGE) return;
    seen.add(key);
    sent += 1;

    const body: ClientErrorInput = {
      source: options.source,
      message: message.slice(0, 500),
      stack: stack?.slice(0, 4000) ?? null,
      path: options.path ? options.path.split(/[?#]/)[0].slice(0, 300) : null,
      digest,
      release: options.release ?? null,
    };
    void fetch(`${options.baseUrl.replace(/\/$/, "")}/client-errors`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // reporting must never break the page
  }
}
