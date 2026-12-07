"use client";

import { useT } from "@/i18n/client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { A11y, FreeMode, Keyboard, Mousewheel } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperClass } from "swiper/types";
import "swiper/css";
import "swiper/css/free-mode";

export type SwipeItem = { key: string; node: ReactNode };

const noop = () => () => {};

/** True once the screen is narrower than `below` pixels (always false on the server and before hydration). */
function useNarrowerThan(below: number): boolean {
  return useSyncExternalStore(
    (change) => {
      if (!Number.isFinite(below)) return () => {};
      const query = window.matchMedia(`(max-width: ${below - 0.02}px)`);
      query.addEventListener("change", change);
      return () => query.removeEventListener("change", change);
    },
    () => !Number.isFinite(below) || window.matchMedia(`(max-width: ${below - 0.02}px)`).matches,
    () => false,
  );
}

/**
 * A row of cards or photos that swipes with Swiper.
 * `listClassName` is the plain layout used on the server and on screens at or above `swipeBelow` (e.g. a grid on desktop),
 * so nothing jumps when the page loads; below that width the row becomes a Swiper slider.
 * Use `swipeBelow={Infinity}` for a row that always swipes. Give each slide its width through `slideClassName`.
 */
export function SwipeRow({
  items,
  label,
  listClassName,
  slideClassName = "",
  swipeBelow = 640,
  free = false,
  gap = 16,
  className = "",
}: {
  items: SwipeItem[];
  label: string;
  listClassName: string;
  slideClassName?: string;
  swipeBelow?: number;
  /** Photos glide freely; cards stop one at a time. */
  free?: boolean;
  gap?: number;
  className?: string;
}) {
  const t = useT();
  const narrow = useNarrowerThan(swipeBelow);
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const [swiper, setSwiper] = useState<SwiperClass | null>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  if (!hydrated || !narrow || items.length < 2) {
    return (
      <ul className={`${listClassName} ${className}`} aria-label={label}>
        {items.map((item) => (
          <li key={item.key} className={`${slideClassName} shrink-0`}>
            {item.node}
          </li>
        ))}
      </ul>
    );
  }

  const readEdges = (s: SwiperClass) => setEdges({ start: s.isBeginning, end: s.isEnd });

  return (
    <div className={`swipe-row relative ${className}`}>
      <Swiper
        modules={[A11y, FreeMode, Keyboard, Mousewheel]}
        slidesPerView="auto"
        spaceBetween={gap}
        freeMode={free ? { enabled: true, sticky: false, momentumBounce: false } : false}
        mousewheel={{ forceToAxis: true }}
        keyboard={{ enabled: true, onlyInViewport: true }}
        watchSlidesProgress
        a11y={{ prevSlideMessage: t("Previous slide"), nextSlideMessage: t("Next slide") }}
        aria-label={label}
        onSwiper={(s) => {
          setSwiper(s);
          readEdges(s);
        }}
        onSlideChange={readEdges}
        onProgress={readEdges}
        onResize={readEdges}
        className="swipe-row-track"
      >
        {items.map((item) => (
          <SwiperSlide key={item.key} className={`${slideClassName} h-auto`}>
            {item.node}
          </SwiperSlide>
        ))}
      </Swiper>
      {swipeBelow === Infinity && !(edges.start && edges.end) ? (
        <>
          <RowButton side="start" label={t("Previous slide")} hidden={edges.start} onClick={() => swiper?.slidePrev()} />
          <RowButton side="end" label={t("Next slide")} hidden={edges.end} onClick={() => swiper?.slideNext()} />
        </>
      ) : null}
    </div>
  );
}

function RowButton({ side, label, hidden, onClick }: { side: "start" | "end"; label: string; hidden: boolean; onClick: () => void }) {
  const Icon = side === "start" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      tabIndex={-1}
      className={`swipe-row-button absolute top-1/2 z-10 hidden size-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-gula-900 shadow-md transition-opacity hover:bg-white sm:flex dark:bg-santan-900/90 dark:text-coconut ${side === "start" ? "left-1" : "right-1"} ${hidden ? "pointer-events-none opacity-0" : "opacity-100"}`}
    >
      <Icon className="size-5" aria-hidden />
    </button>
  );
}
