"use client";

import Link from "@/components/site/link";
import type { BannerAction } from "@cendol/api-client";
import { ArrowRight, AtSign, ExternalLink, MessageCircle, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";

const API = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
const REDUCED = "(prefers-reduced-motion: reduce)";

/** True when the reader asked their device for less motion. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(REDUCED);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
}

export const prefersReducedMotion = () => window.matchMedia(REDUCED).matches;

/** Counts a tap without slowing the reader down (fire and forget), e.g. countTap("banners", id). */
export function countTap(kind: "banners" | "marquee", id: string) {
  try {
    if (API && "sendBeacon" in navigator) navigator.sendBeacon(`${API}/public/${kind}/${encodeURIComponent(id)}/click`);
  } catch {
    // counting is a nice-to-have
  }
}

/**
 * Counts banners as seen once at least half of the block is on screen (once per page view), so staff can
 * compare views with taps. Attach the returned ref to the block that holds the banners.
 */
export function useCountViews<T extends HTMLElement>(ids: string[]) {
  const ref = useRef<T>(null);
  const key = ids.join(",");
  useEffect(() => {
    const el = ref.current;
    if (!el || !key || !API || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        try {
          const body = new FormData();
          for (const id of key.split(",")) body.append("ids[]", id);
          navigator.sendBeacon(`${API}/public/banners/views`, body);
        } catch {
          // counting is a nice-to-have
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [key]);
  return ref;
}

/** The icon that says what a tap does. */
export function tapIcon(action: BannerAction): LucideIcon {
  return action === "whatsapp" ? MessageCircle : action === "email" ? AtSign : action === "new_tab" ? ExternalLink : ArrowRight;
}

/** Default button words when staff didn't write any. Pass the page's t(). */
export function tapLabel(action: BannerAction, t: (key: string) => string): string {
  return action === "whatsapp" ? t("Chat on WhatsApp") : action === "email" ? t("Send an e-mail") : action === "new_tab" ? t("Visit website") : t("Find out more");
}

interface TapLinkProps {
  href: string | null;
  action: BannerAction;
  onTap?: () => void;
  className: string;
  children: ReactNode;
  tabIndex?: number;
  title?: string;
}

/** The right kind of link for what a banner or marquee line does: a page here, a site in a new tab, WhatsApp or e-mail. */
export function TapLink({ href, action, onTap, className, children, tabIndex, title }: TapLinkProps) {
  if (!href) return <div className={className}>{children}</div>;
  if (action === "link" && href.startsWith("/")) {
    return (
      <Link href={href} className={className} onClick={onTap} tabIndex={tabIndex} title={title}>
        {children}
      </Link>
    );
  }
  const newTab = action === "new_tab" || action === "whatsapp";
  return (
    <a href={href} className={className} onClick={onTap} tabIndex={tabIndex} title={title} {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
      {children}
    </a>
  );
}
