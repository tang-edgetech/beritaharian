"use client";

import { MediaImage } from "@/components/news/media-image";
import { useT, useTitleCase } from "@/i18n/client";
import type { PublicBanner } from "@cendol/api-client";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import {
  createElement,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { A11y, Autoplay, EffectCreative, Keyboard } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperClass } from "swiper/types";
import {
  countTap,
  TapLink,
  tapIcon,
  tapLabel,
  useCountViews,
  useReducedMotion,
} from "./tap-link";
import "swiper/css";
import "swiper/css/effect-creative";

const EVERY_MS = 6000;
/** Loop needs enough slides to fill both sides of the one in front. */
const LOOP_FROM = 4;
const SLIDE_WIDTH = "w-[86%] sm:w-[72%] lg:w-[66%]";
const noop = () => () => {};

/**
 * The premium banners: a 3D carousel at the top of the home page, built on Swiper.
 * The banner in front is full size; the ones beside it sit further back, dimmed, so readers can see there is more.
 * It loops, swipes, and moves on by itself every few seconds unless the reader prefers less motion,
 * is pointing at it, or is using the keyboard inside it. Tapping a banner at the side brings it to the front.
 */
export function BannerSlider({ banners }: { banners: PublicBanner[] }) {
  const t = useT();
  const reduced = useReducedMotion();
  // null: the reader hasn't chosen, so it plays unless they prefer less motion
  const [choice, setChoice] = useState<boolean | null>(null);
  const playing = choice ?? !reduced;
  const [swiper, setSwiper] = useState<SwiperClass | null>(null);
  const [index, setIndex] = useState(0);
  // Swiper reads the clock as it starts, so it only starts in the browser; until then the first banner sits where it will be
  const hydrated = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const count = banners.length;
  // the first slide is what everyone sees
  const seen = useCountViews<HTMLElement>(banners.slice(0, 1).map((b) => b.id));

  if (!count) return null;

  if (count === 1) {
    return (
      <section
        ref={seen}
        className="banner-slider site-container"
        aria-label={t("Featured")}
      >
        <BannerFace banner={banners[0]} active priority />
      </section>
    );
  }

  const toggle = () => {
    const next = !playing;
    setChoice(next);
    if (next) swiper?.autoplay.start();
    else swiper?.autoplay.stop();
  };

  return (
    <section
      ref={seen}
      className="banner-slider site-container flex flex-col gap-3"
      aria-roledescription={t("carousel")}
      aria-label={t("Featured")}
      onFocusCapture={() => swiper?.autoplay.pause()}
      onBlurCapture={() => playing && swiper?.autoplay.resume()}
    >
      {hydrated ? (
        <Swiper
          modules={[A11y, Autoplay, EffectCreative, Keyboard]}
          effect="creative"
          grabCursor
          centeredSlides
          slidesPerView="auto"
          loop={count >= LOOP_FROM}
          rewind={count < LOOP_FROM}
          speed={650}
          slideToClickedSlide
          keyboard={{ enabled: true, onlyInViewport: true }}
          autoplay={
            playing
              ? {
                  delay: EVERY_MS,
                  disableOnInteraction: false,
                  pauseOnMouseEnter: true,
                }
              : false
          }
          creativeEffect={{
            limitProgress: 3,
            shadowPerProgress: true,
            prev: {
              translate: ["-58%", 0, -220],
              rotate: [0, 0, -1.5],
              opacity: 0.75,
              shadow: true,
            },
            next: {
              translate: ["58%", 0, -220],
              rotate: [0, 0, 1.5],
              opacity: 0.75,
              shadow: true,
            },
          }}
          a11y={{
            prevSlideMessage: t("Previous slide"),
            nextSlideMessage: t("Next slide"),
            slideRole: "group",
            itemRoleDescriptionMessage: t("slide"),
          }}
          onSwiper={setSwiper}
          onRealIndexChange={(s) => setIndex(s.realIndex)}
          className="banner-carousel w-full overflow-hidden py-2"
        >
          {banners.map((b, i) => (
            <SwiperSlide
              key={b.id}
              className={`banner-slide ${SLIDE_WIDTH}`}
              aria-label={t("{n} of {count}", { n: i + 1, count })}
            >
              {({ isActive }) => (
                <BannerFace banner={b} active={isActive} priority={i === 0} />
              )}
            </SwiperSlide>
          ))}
        </Swiper>
      ) : (
        <div className="banner-carousel flex justify-center py-2">
          <div className={SLIDE_WIDTH}>
            <BannerFace banner={banners[0]} active priority />
          </div>
        </div>
      )}

      <div className="banner-controls flex items-center justify-center gap-3">
        <SliderButton
          label={t("Previous slide")}
          onClick={() => swiper?.slidePrev()}
        >
          <ChevronLeft className="size-5" aria-hidden />
        </SliderButton>
        <div
          className="flex items-center gap-1.5"
          role="group"
          aria-label={t("Choose a slide")}
        >
          {banners.map((b, i) => (
            <button
              key={b.id}
              type="button"
              onClick={() => swiper?.slideToLoop(i)}
              title={b.title}
              aria-label={t("Show slide {n}: {title}", {
                n: i + 1,
                title: b.title,
              })}
              aria-current={i === index ? "true" : undefined}
              className={`h-2.5 rounded-full transition-all ${i === index ? "w-6 bg-satay-600 dark:bg-marigold-400" : "w-2.5 bg-santan-300 hover:bg-santan-400 dark:bg-santan-700 dark:hover:bg-santan-600"}`}
            />
          ))}
        </div>
        <SliderButton
          label={t("Next slide")}
          onClick={() => swiper?.slideNext()}
        >
          <ChevronRight className="size-5" aria-hidden />
        </SliderButton>
        <SliderButton
          label={playing ? t("Pause the slider") : t("Play the slider")}
          onClick={toggle}
        >
          {playing ? (
            <Pause className="size-4" aria-hidden />
          ) : (
            <Play className="size-4" aria-hidden />
          )}
        </SliderButton>
      </div>
    </section>
  );
}

/** One banner: picture, words and button. Banners at the side can't be followed until they come to the front. */
function BannerFace({
  banner: b,
  active,
  priority,
}: {
  banner: PublicBanner;
  active: boolean;
  priority: boolean;
}) {
  const t = useT();
  const tc = useTitleCase();
  return (
    <div className="banner-face relative overflow-hidden rounded-card bg-gula-900 shadow-lg">
      <TapLink
        href={b.href}
        action={b.action}
        onTap={() => countTap("banners", b.id)}
        className={`group block ${active ? "" : "pointer-events-none"}`}
        tabIndex={active ? undefined : -1}
      >
        {b.image ? (
          <MediaImage
            media={{ ...b.image, alt: "" }}
            sizes="(min-width: 1280px) 860px, (min-width: 640px) 72vw, 86vw"
            priority={priority}
            className="aspect-square w-full object-cover sm:aspect-[16/7]"
          />
        ) : (
          <div className="aspect-square w-full bg-gula-800 sm:aspect-[16/7]" />
        )}
        <div className="absolute inset-0 flex flex-col justify-end gap-2 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-5 text-white sm:bg-gradient-to-r sm:from-black/75 sm:via-black/35 sm:p-8">
          {b.is_sponsored ? (
            <span className="self-start rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-bold text-gula-900">
              {tc(t("Sponsored"))}
            </span>
          ) : null}
          <h2 className="font-display text-2xl leading-tight font-black text-balance sm:max-w-xl sm:text-4xl">
            {b.title}
          </h2>
          {b.subtitle ? (
            <p className="line-clamp-2 text-sm text-white/90 sm:max-w-xl sm:text-lg">
              {b.subtitle}
            </p>
          ) : null}
          {b.href ? (
            <span className="mt-1 inline-flex h-11 items-center gap-2 self-start rounded-full bg-marigold-400 px-5 text-sm font-extrabold text-gula-900 transition-colors group-hover:bg-marigold-300">
              {b.button_label ?? tapLabel(b.action, t)}
              {createElement(tapIcon(b.action), {
                className: "size-4",
                "aria-hidden": true,
              })}
            </span>
          ) : null}
        </div>
      </TapLink>
    </div>
  );
}

function SliderButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className="flex size-9 items-center justify-center rounded-full border border-santan-200 bg-white text-gula-900 hover:border-santan-400 focus-visible:outline-2 focus-visible:outline-satay-600 dark:border-santan-700 dark:bg-santan-900 dark:text-coconut"
    >
      {children}
    </button>
  );
}
