"use client";

import { useRef, type ReactNode } from "react";
import { useGsap, type MotionKit } from "./use-gsap";

/** Still below the screen: anything the reader can already see is left alone, so nothing blinks. */
const isBelow = (el: Element) => el.getBoundingClientRect().top > window.innerHeight;

/** Cards come up one after another as they enter the screen. */
function rise({ gsap }: MotionKit, el: HTMLElement) {
  gsap.utils.toArray<HTMLElement>("[data-rise], .rise-list > *", el).filter(isBelow).forEach((item, i) => {
    gsap.from(item, {
      y: 70,
      rotation: i % 2 ? 2.5 : -2.5,
      opacity: 0,
      duration: 0.7,
      delay: (i % 3) * 0.08,
      ease: "power3.out",
      clearProps: "transform,opacity",
      scrollTrigger: { trigger: item, start: "top 94%", once: true },
    });
  });
}

/** Every second card drifts at its own speed. Not on phones, where the cards are swiped sideways. */
function drift({ gsap }: MotionKit, el: HTMLElement) {
  gsap.matchMedia().add("(min-width: 640px)", () => {
    gsap.utils.toArray<HTMLElement>("li", el).forEach((item, i) => {
      if (i % 2) gsap.fromTo(item, { y: 90 }, { y: -30, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: 0.6 } });
    });
  });
}

/** A sentence lights up word by word while it crosses the screen. */
function words({ gsap }: MotionKit, el: HTMLElement) {
  gsap.fromTo("[data-word]", { opacity: 0.15 }, { opacity: 1, stagger: 0.1, ease: "none", scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 50%", scrub: 0.5 } });
}

/** Two sides come together around the button in the middle. */
function meet({ gsap }: MotionKit, el: HTMLElement) {
  const scrollTrigger = { trigger: el, start: "top 95%", end: "center 75%", scrub: 0.6 };
  gsap.from("[data-from=left]", { xPercent: -100, ease: "none", scrollTrigger });
  gsap.from("[data-from=right]", { xPercent: 100, ease: "none", scrollTrigger });
}

const EFFECTS = { rise, drift, words, meet };

/**
 * Gives what is inside it a scroll effect. `rise` moves the children of a `.rise-list` or anything marked `data-rise`;
 * `drift` moves every second list item; `words` needs `data-word`; `meet` needs `data-from`.
 * Keep it off alerts and stories: people open those for quick information.
 */
export function ScrollEffect({ effect, className, children }: { effect: keyof typeof EFFECTS; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useGsap(ref, EFFECTS[effect]);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
