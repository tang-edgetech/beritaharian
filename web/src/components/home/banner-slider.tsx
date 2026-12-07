"use client";

import { MediaImage } from "@/components/news/media-image";
import Link from "@/components/site/link";
import { useT } from "@/i18n/client";
import type { PublicBanner } from "@cendol/api-client";
import { ArrowRight, AtSign, ChevronLeft, ChevronRight, ExternalLink, MessageCircle, Pause, Play } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

const API = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
const EVERY_MS = 6000;
const REDUCED = "(prefers-reduced-motion: reduce)";

/** True when the reader asked their device for less motion. */
function useReducedMotion(): boolean {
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

/** Counts a tap without slowing the reader down (fire and forget). */
function countTap(id: string) {
  try {
    if (API && "sendBeacon" in navigator) navigator.sendBeacon(`${API}/public/banners/${encodeURIComponent(id)}/click`);
  } catch {
    // counting is a nice-to-have
  }
}

/** The right kind of link for what the banner does: a page here, a site in a new tab, WhatsApp or e-mail. */
function BannerLink({ banner, className, children, tabIndex }: { banner: PublicBanner; className: string; children: ReactNode; tabIndex?: number }) {
  const href = banner.href;
  const onClick = () => countTap(banner.id);
  if (!href) return <div className={className}>{children}</div>;
  if (banner.action === "link" && href.startsWith("/")) {
    return (
      <Link href={href} className={className} onClick={onClick} tabIndex={tabIndex}>
        {children}
      </Link>
    );
  }
  const newTab = banner.action === "new_tab" || banner.action === "whatsapp";
  return (
    <a href={href} className={className} onClick={onClick} tabIndex={tabIndex} {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
      {children}
    </a>
  );
}

/**
 * The slider at the top of the home page. Swipe or use the arrows; it moves on by itself every few seconds
 * unless the reader prefers less motion, is pointing at it, or is using the keyboard inside it.
 * Built on native scroll-snap, so swiping feels like the phone's own.
 */
export function BannerSlider({ banners }: { banners: PublicBanner[] }) {
  const t = useT();
  const track = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);
  const reduced = useReducedMotion();
  // null: the reader hasn't chosen, so it plays unless they prefer less motion
  const [choice, setChoice] = useState<boolean | null>(null);
  const playing = choice ?? !reduced;
  const [held, setHeld] = useState(false);
  const count = banners.length;

  const go = useCallback(
    (next: number) => {
      const el = track.current;
      if (!el || !count) return;
      const target = (next + count) % count;
      el.scrollTo({ left: target * el.clientWidth, behavior: window.matchMedia(REDUCED).matches ? "auto" : "smooth" });
    },
    [count],
  );

  // which slide is showing, from the scroll position (covers swipes too)
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth))));
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (!playing || held || count < 2) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") go(index + 1);
    }, EVERY_MS);
    return () => window.clearInterval(timer);
  }, [playing, held, count, index, go]);

  if (!count) return null;

  const buttonLabel = (b: PublicBanner) =>
    b.button_label ?? (b.action === "whatsapp" ? t("Chat on WhatsApp") : b.action === "email" ? t("Send an e-mail") : b.action === "new_tab" ? t("Visit website") : t("Find out more"));
  const ActionIcon = (b: PublicBanner) => (b.action === "whatsapp" ? MessageCircle : b.action === "email" ? AtSign : b.action === "new_tab" ? ExternalLink : ArrowRight);

  return (
    <section
      className="banner-slider site-container"
      aria-roledescription={t("carousel")}
      aria-label={t("Featured")}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocusCapture={() => setHeld(true)}
      onBlurCapture={() => setHeld(false)}
    >
      <div className="relative overflow-hidden rounded-card bg-gula-900">
        <ul ref={track} className="banner-track flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain no-scrollbar">
          {banners.map((b, i) => {
            const Icon = ActionIcon(b);
            return (
              <li
                key={b.id}
                className="banner-slide relative w-full shrink-0 snap-start"
                aria-roledescription={t("slide")}
                aria-label={t("{n} of {count}", { n: i + 1, count })}
                aria-hidden={i !== index}
              >
                <BannerLink banner={b} className="group block" tabIndex={i === index ? undefined : -1}>
                  {b.image ? (
                    <MediaImage media={{ ...b.image, alt: "" }} sizes="(min-width: 1280px) 1200px, 100vw" priority={i === 0} className="aspect-[4/3] w-full object-cover sm:aspect-[21/8]" />
                  ) : (
                    <div className="aspect-[4/3] w-full bg-gula-800 sm:aspect-[21/8]" />
                  )}
                  <div className="absolute inset-0 flex flex-col justify-end gap-2 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-5 pb-12 text-white sm:max-w-2xl sm:bg-gradient-to-r sm:from-black/70 sm:via-black/35 sm:p-10 sm:pb-14">
                    {b.is_sponsored ? <span className="self-start rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-bold text-gula-900">{t("Sponsored")}</span> : null}
                    <h2 className="font-display text-2xl leading-tight font-black text-balance sm:text-4xl">{b.title}</h2>
                    {b.subtitle ? <p className="line-clamp-2 text-sm text-white/90 sm:text-lg">{b.subtitle}</p> : null}
                    {b.href ? (
                      <span className="mt-1 inline-flex h-11 items-center gap-2 self-start rounded-full bg-marigold-400 px-5 text-sm font-extrabold text-gula-900 transition-colors group-hover:bg-marigold-300">
                        {buttonLabel(b)}
                        <Icon className="size-4" aria-hidden />
                      </span>
                    ) : null}
                  </div>
                </BannerLink>
              </li>
            );
          })}
        </ul>

        {count > 1 ? (
          <div className="banner-controls absolute right-3 bottom-3 left-3 flex items-center justify-between gap-2 sm:right-5 sm:left-auto sm:justify-end">
            <div className="flex items-center gap-1.5" role="group" aria-label={t("Choose a slide")}>
              {banners.map((b, i) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => go(i)}
                  title={b.title}
                  aria-label={t("Show slide {n}: {title}", { n: i + 1, title: b.title })}
                  aria-current={i === index ? "true" : undefined}
                  className={`h-2.5 rounded-full transition-all ${i === index ? "w-6 bg-white" : "w-2.5 bg-white/50 hover:bg-white/80"}`}
                />
              ))}
            </div>
            <div className="flex items-center gap-1">
              <SliderButton label={playing ? t("Pause the slider") : t("Play the slider")} onClick={() => setChoice(!playing)}>
                {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
              </SliderButton>
              <SliderButton label={t("Previous slide")} onClick={() => go(index - 1)}>
                <ChevronLeft className="size-5" aria-hidden />
              </SliderButton>
              <SliderButton label={t("Next slide")} onClick={() => go(index + 1)}>
                <ChevronRight className="size-5" aria-hidden />
              </SliderButton>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}

function SliderButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className="flex size-9 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm hover:bg-black/65 focus-visible:outline-2 focus-visible:outline-white"
    >
      {children}
    </button>
  );
}
