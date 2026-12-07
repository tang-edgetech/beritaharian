"use client";

import { countTap, TapLink, useReducedMotion } from "@/components/home/tap-link";
import { useT, useTitleCase } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import type { MarqueeKind, PublicMarqueeItem } from "@cendol/api-client";
import { Flame, Info, Megaphone, Pause, Play, Siren, Timer, type LucideIcon } from "lucide-react";
import { useState } from "react";

const KIND: Record<MarqueeKind, { label: string; icon: LucideIcon; chip: string }> = {
  urgent: { label: msg("Urgent"), icon: Siren, chip: "bg-red-600 text-white" },
  hot_deal: { label: msg("Hot deal"), icon: Flame, chip: "bg-satay-500 text-white" },
  limited_offer: { label: msg("Limited offer"), icon: Timer, chip: "bg-marigold-400 text-gula-900" },
  notice: { label: msg("Notice"), icon: Info, chip: "bg-pandan-600 text-white" },
};

/**
 * The running line under the header: urgent notices first, then hot deals and limited offers.
 * It stops while the reader points at it or presses pause, and stands still (scroll by hand) for readers who prefer less motion.
 * Each line can open a page, a website, a WhatsApp chat or an e-mail.
 */
export function MarqueeStrip({ items }: { items: PublicMarqueeItem[] }) {
  const t = useT();
  const tc = useTitleCase();
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  if (!items.length) return null;

  const urgent = items[0].kind === "urgent";
  const moving = !reduced && !paused;
  // longer lists run longer, so lines don't race past
  const speed = items.length <= 3 ? "[animation-duration:25s]" : items.length <= 6 ? "[animation-duration:45s]" : items.length <= 9 ? "[animation-duration:65s]" : "[animation-duration:85s]";

  const line = (item: PublicMarqueeItem, copy: number) => {
    const kind = KIND[item.kind] ?? KIND.notice;
    const Icon = kind.icon;
    return (
      <li key={`${item.id}-${copy}`} className="marquee-item flex shrink-0 items-center" aria-hidden={copy > 0 ? true : undefined}>
        <TapLink
          href={item.href}
          action={item.action}
          onTap={() => countTap("marquee", item.id)}
          tabIndex={copy > 0 ? -1 : undefined}
          className="inline-flex items-center gap-2 px-4 text-sm font-semibold whitespace-nowrap hover:underline"
        >
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-extrabold ${kind.chip}`}>
            <Icon className="size-3.5" aria-hidden />
            {tc(t(kind.label))}
          </span>
          {item.text}
          {item.is_sponsored ? <span className="text-xs font-medium opacity-70">· {t("Sponsored")}</span> : null}
        </TapLink>
      </li>
    );
  };

  return (
    <section
      className={`marquee-strip border-b ${urgent ? "border-red-800 bg-red-700 text-white" : "border-santan-200 bg-gula-900 text-coconut dark:border-santan-800"}`}
      aria-label={t("Deals and announcements")}
    >
      <div className="site-container flex h-10 items-center gap-2">
        <Megaphone className="size-4 shrink-0 opacity-80" aria-hidden />
        <div
          className={`marquee-window relative min-w-0 flex-1 ${moving ? "overflow-hidden" : "overflow-x-auto no-scrollbar"}`}
          onMouseEnter={() => setHeld(true)}
          onMouseLeave={() => setHeld(false)}
          onFocusCapture={() => setHeld(true)}
          onBlurCapture={() => setHeld(false)}
        >
          <ul className={`marquee-track flex w-max ${speed} ${moving ? "animate-marquee" : ""} ${held ? "[animation-play-state:paused]" : ""}`}>
            {items.map((item) => line(item, 0))}
            {/* the second copy makes the loop seamless; screen readers and the keyboard skip it */}
            {moving ? items.map((item) => line(item, 1)) : null}
          </ul>
        </div>
        {!reduced ? (
          <button
            type="button"
            onClick={() => setPaused(!paused)}
            title={paused ? t("Play") : t("Pause")}
            aria-label={paused ? t("Play the announcements") : t("Pause the announcements")}
            className="flex size-8 shrink-0 items-center justify-center rounded-full hover:bg-white/15"
          >
            {paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
          </button>
        ) : null}
      </div>
    </section>
  );
}
