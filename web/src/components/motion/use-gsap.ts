"use client";

import { prefersReducedMotion } from "@/components/home/tap-link";
import type { gsap as Gsap } from "gsap";
import type { ScrollTrigger as Trigger } from "gsap/ScrollTrigger";
import { useEffect, type RefObject } from "react";

export interface MotionKit {
  gsap: typeof Gsap;
  ScrollTrigger: typeof Trigger;
}

let loading: Promise<MotionKit> | null = null;

/** GSAP and its scroll plugin, downloaded once and only by pages that move. */
function loadMotion(): Promise<MotionKit> {
  loading ??= Promise.all([import("gsap"), import("gsap/ScrollTrigger")])
    .then(([{ gsap }, { ScrollTrigger }]) => {
      gsap.registerPlugin(ScrollTrigger);
      ScrollTrigger.config({ ignoreMobileResize: true });
      // parts of a page arrive or grow later (lists, pictures), which moves everything below them
      let timer = 0;
      let height = document.body.offsetHeight;
      new ResizeObserver(() => {
        if (document.body.offsetHeight === height) return;
        height = document.body.offsetHeight;
        window.clearTimeout(timer);
        timer = window.setTimeout(() => ScrollTrigger.refresh(), 200);
      }).observe(document.body);
      return { gsap, ScrollTrigger };
    })
    .catch((error) => {
      loading = null; // try again on the next page
      throw error;
    });
  return loading;
}

interface Options<T> {
  /** Return false to leave everything still, without downloading anything. */
  when?: (el: T) => boolean;
  /** The animation could not be downloaded. */
  onFail?: (el: T) => void;
}

/**
 * Runs an animation on an element and undoes it when the reader leaves. Nothing happens for readers whose device asks
 * for less motion, so the page must always be complete without it. `setup` must be defined outside the component.
 */
export function useGsap<T extends HTMLElement>(ref: RefObject<T | null>, setup: (kit: MotionKit, el: T) => void, { when, onFail }: Options<T> = {}) {
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion() || (when && !when(el))) return;
    let left = false;
    let context: gsap.Context | undefined;
    loadMotion()
      .then((kit) => {
        if (!left) context = kit.gsap.context(() => setup(kit, el), el);
      })
      .catch(() => {
        if (!left) onFail?.(el);
      });
    return () => {
      left = true;
      context?.revert();
    };
  }, [ref, setup, when, onFail]);
}
