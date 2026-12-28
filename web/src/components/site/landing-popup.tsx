"use client";

import { useLang, useT } from "@/i18n/client";
import { localePath } from "@/i18n/config";
import { usePathname } from "@/i18n/navigation";
import { useReader } from "@/lib/auth";
import { tapLabel } from "@/components/home/tap-link";
import type { PopupPage, PopupSettings, PublicPopup } from "@cendol/api-client";
import { PopupView, type PopupPhase } from "@cendol/ui/popup";
import { useCallback, useEffect, useRef, useState } from "react";

const API = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
const PAGES_KEY = "cs-popup-pages";
const UNIT_MS = { minutes: 60_000, hours: 3_600_000, days: 86_400_000 } as const;

/** What this browser remembers about one popup: when it last showed, how many times, and "don't show again". */
type Seen = { at: number; count: number; never?: boolean };

/** Which part of the site a page address belongs to (the address has no language prefix). */
function pageOf(path: string): PopupPage | null {
  if (path === "/") return "home";
  const first = path.split("/")[1] ?? "";
  if (first === "news" || first === "topics") return path.startsWith("/news/events") ? "events" : "news";
  if (first === "business" || first === "site") return "business";
  if (first === "places" || first === "areas") return "places";
  if (first === "map") return "map";
  if (first === "alerts" || first === "report") return "alerts";
  if (first === "events") return "events";
  if (first === "search") return "search";
  if (["account", "my-business", "login", "register"].includes(first)) return "account";
  return null;
}

/** "/places/*" matches /places and everything under it; anything else must match exactly. */
function pathMatches(path: string, pattern: string): boolean {
  const clean = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p);
  if (pattern.endsWith("*")) {
    const base = clean(pattern.slice(0, -1));
    return path === base || path.startsWith(base.endsWith("/") ? base : `${base}/`);
  }
  return clean(path) === clean(pattern);
}

function fitsPage(s: PopupSettings, path: string): boolean {
  if (s.exclude_paths.some((p) => pathMatches(path, p))) return false;
  if (s.pages === "all") return true;
  const page = pageOf(path);
  return (page !== null && s.sections.includes(page)) || s.include_paths.some((p) => pathMatches(path, p));
}

function fitsDevice(s: PopupSettings): boolean {
  if (s.devices === "all") return true;
  const phone = window.matchMedia("(max-width: 767px)").matches;
  return s.devices === "mobile" ? phone : !phone;
}

/* ---- remembering what a reader has seen: nothing, this visit, browser storage or a cookie ---- */

function storageFor(s: PopupSettings): "none" | "session" | "local" | "cookie" {
  if (s.frequency === "always" && !s.dont_show_again && !s.max_shows) return "none";
  if (s.frequency === "session") return "session";
  return s.storage;
}

function readSeen(id: string, s: PopupSettings): Seen | null {
  const key = `cs-popup-${id}`;
  try {
    const where = storageFor(s);
    if (where === "none") return null;
    if (where === "cookie") {
      const match = document.cookie.split("; ").find((c) => c.startsWith(`${key}=`));
      return match ? (JSON.parse(decodeURIComponent(match.slice(key.length + 1))) as Seen) : null;
    }
    const raw = (where === "session" ? sessionStorage : localStorage).getItem(key);
    return raw ? (JSON.parse(raw) as Seen) : null;
  } catch {
    return null;
  }
}

function writeSeen(id: string, s: PopupSettings, seen: Seen) {
  const key = `cs-popup-${id}`;
  try {
    const where = storageFor(s);
    if (where === "none") return;
    if (where === "cookie") {
      // a year covers the longest "show again after"; the popup's own rules decide when it shows again
      document.cookie = `${key}=${encodeURIComponent(JSON.stringify(seen))}; max-age=31536000; path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
      return;
    }
    (where === "session" ? sessionStorage : localStorage).setItem(key, JSON.stringify(seen));
  } catch {
    // private browsing can refuse storage; the popup then simply shows again later
  }
}

/** Whether how-often rules let this popup show now. */
function dueNow(id: string, s: PopupSettings): boolean {
  const seen = readSeen(id, s);
  if (!seen) return true;
  if (seen.never) return false;
  if (s.max_shows && seen.count >= s.max_shows) return false;
  if (s.frequency === "once" || s.frequency === "session") return false;
  if (s.frequency === "period") return Date.now() - seen.at >= s.period_value * UNIT_MS[s.period_unit];
  return true;
}

function count(id: string, event: "view" | "click" | "close") {
  try {
    if (API && "sendBeacon" in navigator) navigator.sendBeacon(`${API}/public/popups/${encodeURIComponent(id)}/${event}`);
  } catch {
    // counting is a nice-to-have
  }
}

/** Pages seen this visit, for "after a few pages". */
function pagesThisVisit(): number {
  try {
    return Number(sessionStorage.getItem(PAGES_KEY) ?? "0");
  } catch {
    return 0;
  }
}

/**
 * The landing popup: picks the highest priority popup that fits this page, device, reader, language and how-often rules,
 * waits for its trigger, then opens it with its transition. At most one popup per page.
 */
export function LandingPopup({ popups }: { popups: PublicPopup[] }) {
  const t = useT();
  const lang = useLang();
  const path = usePathname();
  const reader = useReader();
  const [popup, setPopup] = useState<PublicPopup | null>(null);
  const [phase, setPhase] = useState<PopupPhase>("enter");
  const [canClose, setCanClose] = useState(true);
  const [left, setLeft] = useState(0);
  const returnFocus = useRef<HTMLElement | null>(null);
  const shownOnPath = useRef<string | null>(null);

  // count pages seen this visit
  useEffect(() => {
    try {
      sessionStorage.setItem(PAGES_KEY, String(pagesThisVisit() + 1));
    } catch {
      // ignore
    }
  }, [path]);

  const open = useCallback((p: PublicPopup) => {
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const before = readSeen(p.id, p.settings);
    writeSeen(p.id, p.settings, { at: Date.now(), count: (before?.count ?? 0) + 1, never: false });
    count(p.id, "view");
    setCanClose(p.settings.close_delay === 0);
    setLeft(p.settings.auto_close);
    setPhase("enter");
    setPopup(p);
    // two frames so the browser paints the hidden state before it moves in
    requestAnimationFrame(() => requestAnimationFrame(() => setPhase("open")));
  }, []);

  // choose a popup for this page and wait for its trigger
  useEffect(() => {
    if (shownOnPath.current === path) return;
    const now = Date.now();
    const choice = popups.find(
      (p) =>
        (!p.ends_at || new Date(p.ends_at).getTime() > now) &&
        fitsPage(p.settings, path) &&
        fitsDevice(p.settings) &&
        (p.settings.audience === "all" || (p.settings.audience === "signed_in") === Boolean(reader)) &&
        (!p.settings.languages.length || p.settings.languages.includes(lang)) &&
        dueNow(p.id, p.settings),
    );
    if (!choice) return;
    const s = choice.settings;
    let done = false;
    const fire = () => {
      if (done) return;
      done = true;
      cleanup();
      shownOnPath.current = path;
      open(choice);
    };
    const timers: number[] = [];
    const listeners: [EventTarget, string, EventListener][] = [];
    const on = (target: EventTarget, type: string, fn: EventListener) => {
      target.addEventListener(type, fn, { passive: true });
      listeners.push([target, type, fn]);
    };
    const cleanup = () => {
      timers.forEach((id) => window.clearTimeout(id));
      listeners.forEach(([target, type, fn]) => target.removeEventListener(type, fn));
    };

    switch (s.trigger) {
      case "load":
        timers.push(window.setTimeout(fire, 400));
        break;
      case "delay":
        timers.push(window.setTimeout(fire, s.delay_seconds * 1000));
        break;
      case "pageviews":
        if (pagesThisVisit() >= s.pageviews) timers.push(window.setTimeout(fire, 1500));
        break;
      case "scroll": {
        const check = () => {
          const room = document.documentElement.scrollHeight - window.innerHeight;
          const ratio = room <= 0 ? 100 : (window.scrollY / room) * 100;
          if (ratio >= s.scroll_percent) fire();
        };
        on(window, "scroll", check);
        check();
        break;
      }
      case "exit": {
        // computers: the pointer leaves through the top of the window; phones: a quick scroll back up after reading a bit
        on(document, "mouseout", (e) => {
          const event = e as MouseEvent;
          if (!event.relatedTarget && event.clientY <= 0) fire();
        });
        let deepest = 0;
        let last = { y: window.scrollY, at: Date.now() };
        on(window, "scroll", () => {
          const y = window.scrollY;
          deepest = Math.max(deepest, y);
          const speed = (last.y - y) / Math.max(1, Date.now() - last.at);
          if (deepest > window.innerHeight && speed > 1.5) fire();
          last = { y, at: Date.now() };
        });
        break;
      }
      case "idle": {
        let timer = window.setTimeout(fire, s.idle_seconds * 1000);
        timers.push(timer);
        const reset = () => {
          window.clearTimeout(timer);
          timer = window.setTimeout(fire, s.idle_seconds * 1000);
          timers.push(timer);
        };
        for (const type of ["scroll", "pointermove", "keydown", "touchstart"]) on(window, type, reset);
        break;
      }
    }
    return cleanup;
  }, [path, popups, reader, lang, open]);

  const close = useCallback(
    (how: "close" | "click" | "never" = "close") => {
      if (!popup) return;
      if (how === "never") writeSeen(popup.id, popup.settings, { ...(readSeen(popup.id, popup.settings) ?? { at: Date.now(), count: 1 }), never: true });
      if (how !== "click") count(popup.id, "close");
      setPhase("leave");
      const leaving = popup;
      window.setTimeout(() => {
        setPopup((current) => (current === leaving ? null : current));
        returnFocus.current?.focus?.({ preventScroll: true });
      }, leaving.settings.transition === "none" ? 0 : leaving.settings.duration);
    },
    [popup],
  );

  // the close button can wait a few seconds; the popup can close by itself; Esc closes it
  useEffect(() => {
    if (!popup || phase !== "open") return;
    const s = popup.settings;
    const timers: number[] = [];
    if (s.close_delay > 0) timers.push(window.setTimeout(() => setCanClose(true), s.close_delay * 1000));
    let tick = 0;
    if (s.auto_close > 0) {
      const started = Date.now();
      tick = window.setInterval(() => {
        const remaining = s.auto_close - Math.floor((Date.now() - started) / 1000);
        setLeft(remaining);
        if (remaining <= 0) close();
      }, 1000);
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && s.close_on_esc) close();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      window.clearInterval(tick);
      window.removeEventListener("keydown", onKey);
    };
  }, [popup, phase, close]);

  // keep the page still behind a popup with a backdrop
  useEffect(() => {
    if (!popup || popup.settings.overlay === 0) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, [popup]);

  if (!popup) return null;
  const s = popup.settings;
  const internal = popup.action === "link" && popup.href?.startsWith("/");
  const href = popup.href ? (internal ? localePath(lang, popup.href) : popup.href) : null;

  return (
    <PopupView
      content={popup}
      look={s}
      phase={phase}
      href={href}
      newTab={popup.action === "new_tab" || popup.action === "whatsapp"}
      canClose={canClose}
      onClose={() => close()}
      onBackdrop={s.close_on_backdrop && canClose ? () => close() : undefined}
      onAction={() => {
        count(popup.id, "click");
        if (s.close_after_click) close("click");
      }}
      onNeverAgain={s.dont_show_again ? () => close("never") : undefined}
      footnote={s.auto_close > 0 && phase === "open" ? t("Closes in {seconds} s", { seconds: Math.max(0, left) }) : undefined}
      labels={{ close: t("Close"), sponsored: t("Sponsored"), button: tapLabel(popup.action, t), neverAgain: t("Don't show this again"), dialog: t("Advertisement") }}
    />
  );
}
