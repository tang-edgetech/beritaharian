"use client";

import { useGsap, type MotionKit } from "@/components/motion/use-gsap";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { hideOpeningToday, showOpeningToday, takeOpening } from "./when-to-show";

/** What happened to the scene while the reader moves around the site without reloading. */
const visit: { started: boolean; wasOpen: boolean; place?: string } = { started: false, wasOpen: false };

/** The step in the browser's history: the same one again after Back, a new one after a link. Missing in older browsers. */
const historyPlace = () => (window as Window & { navigation?: { currentEntry?: { key: string } | null } }).navigation?.currentEntry?.key;

const isShown = (el: HTMLElement) => el.dataset.show !== undefined;
const hide = (el: HTMLElement) => {
  delete el.dataset.show;
};

/**
 * All led by the scroll: the headline slides over the bowl from "Apa" in the middle to "Melaka?" in the middle, the bowl keeps growing for a moment, a dark circle
 * opens from it, and three words take turns. (Flow agreed 28 December 2026; the numbers are parts of the whole scroll.)
 */
function playOpening({ gsap }: MotionKit, el: HTMLElement) {
  const find = gsap.utils.selector(el);
  const stage = find<HTMLElement>("[data-stage]")[0];
  const giant = find<HTMLElement>("[data-giant]")[0];
  const panels = find<HTMLElement>("[data-panel]");

  // how far to slide so that "Melaka?" stops in the middle of the screen
  const lastWord = find<HTMLElement>("[data-giant-end]")[0];
  const toLastWord = () => stage.offsetWidth / 2 - (giant.offsetLeft + lastWord.offsetLeft + lastWord.offsetWidth / 2);

  gsap.to("[data-bowl]", { y: -12, rotation: 3, duration: 1.6, yoyo: true, repeat: -1, ease: "sine.inOut" });

  const scene = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: el,
      start: () => `top ${parseFloat(getComputedStyle(stage).top)}`,
      end: () => `+=${el.offsetHeight - stage.offsetHeight}`,
      scrub: 0.6,
      invalidateOnRefresh: true,
    },
  });
  scene
    .to(giant, { x: toLastWord, duration: 1.6 }, 0)
    .to("[data-bowl]", { scale: 1.25, duration: 1.3, ease: "power1.inOut" }, 1.1)
    .to("[data-dark]", { clipPath: "circle(130% at 50% 64%)", duration: 0.8, ease: "power2.in" }, 2.4)
    .to("[data-bit]", { y: (i: number) => -(240 + (i % 5) * 200), duration: 4 }, 2.5);

  panels.forEach((panel, i) => {
    const at = 3.05 + i * 1.05;
    const side = i % 2 ? -1 : 1;
    scene
      .set(panel, { autoAlpha: 1 }, at)
      .fromTo(panel.querySelector("[data-panel-word]"), { rotationY: 70 * side, xPercent: 40 * side, opacity: 0 }, { rotationY: 0, xPercent: 0, opacity: 1, duration: 0.45, ease: "power2.out" }, at)
      .fromTo(panel.querySelector("[data-panel-rest]"), { y: 50, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3 }, at + 0.2);
    // the last one stays until the scene scrolls away
    if (i < panels.length - 1) scene.to(panel, { yPercent: -22, autoAlpha: 0, duration: 0.25 }, at + 0.85);
    else scene.to({}, { duration: 0.45 }, at + 0.6);
  });
}

/**
 * The frame of the opening scene. It is taller than the screen; the stage inside stays put (position: sticky) while the
 * reader scrolls through it. Hidden unless this is the start of a visit (when-to-show.ts).
 */
export function OpeningScene({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const place = historyPlace();
    // on a fresh load the script in the page has already decided
    if (visit.started || !isShown(el)) {
      // With the browser's Back button the scene must be as they left it, or they would land in the wrong place.
      // Coming by a link starts at the news.
      const asLeft = visit.started && place !== undefined && place === visit.place;
      if (asLeft ? visit.wasOpen : takeOpening()) el.dataset.show = "";
      else hide(el);
    }
    visit.started = true;
    visit.place = place;
    return () => {
      visit.wasOpen = isShown(el);
    };
  }, []);
  useGsap(ref, playOpening, { when: isShown, onFail: hide });

  return (
    <section ref={ref} className="opening-scene relative hidden h-[485svh] data-show:block sm:h-[565svh] print:hidden" aria-label={label} suppressHydrationWarning>
      {children}
    </section>
  );
}

/** Long enough to see the tick before the scene goes. */
const TICK_MS = 450;

/** A tick keeps the scene away for the rest of the day, then goes on to the top story. */
export function HideTodayCheckbox({ nextId, className, children }: { nextId: string; className: string; children: ReactNode }) {
  return (
    <label className={`inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-full bg-santan-950 px-4 text-sm font-extrabold text-coconut has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-coconut hover:bg-gula-800 sm:px-5 ${className}`}>
      <input
        type="checkbox"
        className="size-5 cursor-pointer accent-marigold-400 outline-none"
        onChange={(event) => {
          const box = event.currentTarget;
          if (!box.checked) return showOpeningToday();
          hideOpeningToday();
          window.setTimeout(() => {
            const scene = box.closest<HTMLElement>(".opening-scene");
            if (!box.checked || !scene) return;
            hide(scene);
            const next = document.getElementById(nextId);
            next?.scrollIntoView();
            next?.focus({ preventScroll: true });
          }, TICK_MS);
        }}
      />
      {children}
    </label>
  );
}
