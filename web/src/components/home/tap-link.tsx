"use client";

import Link from "@/components/site/link";
import type { BannerAction } from "@cendol/api-client";
import { ArrowRight, AtSign, ExternalLink, MessageCircle, type LucideIcon } from "lucide-react";
import { useSyncExternalStore, type ReactNode } from "react";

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
