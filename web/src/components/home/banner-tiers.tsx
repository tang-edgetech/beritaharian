"use client";

import { MediaImage } from "@/components/news/media-image";
import { useLang, useT, useTitleCase } from "@/i18n/client";
import { formatDate } from "@/lib/format";
import type { PublicBanner } from "@cendol/api-client";
import { CalendarClock, Megaphone, Pin } from "lucide-react";
import { SwipeRow } from "@/components/site/swipe-row";
import { countTap, TapLink, tapIcon, tapLabel, useCountViews } from "./tap-link";

function SponsoredTag({ banner }: { banner: PublicBanner }) {
  const t = useT();
  const tc = useTitleCase();
  return banner.is_sponsored ? (
    <span className="sponsored-tag absolute top-2 left-2 rounded-full bg-white/90 px-2 py-0.5 text-xs font-bold text-gula-900">{tc(t("Sponsored"))}</span>
  ) : null;
}

/**
 * Standard banners: a strip of picture cards under the top stories.
 * Phones swipe through them (Swiper); wider screens see them side by side, three to a row.
 */
export function StandardBanners({ banners }: { banners: PublicBanner[] }) {
  const t = useT();
  const seen = useCountViews<HTMLElement>(banners.map((b) => b.id));
  if (!banners.length) return null;
  return (
    <section ref={seen} className="banner-cards site-container" aria-label={t("Featured offers")}>
      <SwipeRow
        label={t("Featured offers")}
        listClassName="banner-cards-track flex gap-4 overflow-x-auto no-scrollbar sm:grid sm:grid-cols-2 sm:overflow-visible lg:grid-cols-3"
        slideClassName="banner-card w-[85%] sm:w-auto"
        items={banners.map((b) => {
          const Icon = tapIcon(b.action);
          return {
            key: b.id,
            node: (
              <TapLink
                href={b.href}
                action={b.action}
                onTap={() => countTap("banners", b.id)}
                className="group flex h-full flex-col overflow-hidden rounded-card border border-santan-200 bg-white hover:border-santan-400 dark:border-santan-800 dark:bg-santan-900"
              >
                <div className="relative">
                  {b.image ? (
                    <MediaImage media={{ ...b.image, alt: "" }} sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 85vw" className="aspect-video w-full object-cover" />
                  ) : (
                    <div className="aspect-video w-full bg-santan-100 dark:bg-santan-800" />
                  )}
                  <SponsoredTag banner={b} />
                </div>
                <div className="flex flex-1 flex-col gap-1 p-4">
                  <h3 className="font-display text-lg leading-snug font-black text-gula-900 dark:text-coconut">{b.title}</h3>
                  {b.subtitle ? <p className="line-clamp-2 text-sm text-santan-700 dark:text-santan-300">{b.subtitle}</p> : null}
                  {b.href ? (
                    <span className="mt-auto inline-flex items-center gap-1.5 pt-2 text-sm font-extrabold text-pandan-700 group-hover:underline dark:text-pandan-300">
                      {b.button_label ?? tapLabel(b.action, t)}
                      <Icon className="size-4" aria-hidden />
                    </span>
                  ) : null}
                </div>
              </TapLink>
            ),
          };
        })}
      />
    </section>
  );
}

/** Basic banners: small picture tiles in a "Promotions" row further down the home page. */
export function BasicBanners({ banners }: { banners: PublicBanner[] }) {
  const t = useT();
  const tc = useTitleCase();
  const seen = useCountViews<HTMLElement>(banners.map((b) => b.id));
  if (!banners.length) return null;
  return (
    <section ref={seen} className="banner-tiles site-container flex flex-col gap-4" aria-labelledby="banner-tiles-title">
      <h2 id="banner-tiles-title" className="inline-flex items-center gap-2 font-display text-2xl font-black text-gula-900 dark:text-coconut">
        <Megaphone className="size-6 text-satay-600" aria-hidden />
        {tc(t("Promotions"))}
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {banners.map((b) => (
          <li key={b.id} className="banner-tile min-w-0">
            <TapLink
              href={b.href}
              action={b.action}
              onTap={() => countTap("banners", b.id)}
              title={b.subtitle ?? undefined}
              className="group block overflow-hidden rounded-card border border-santan-200 bg-white hover:border-santan-400 dark:border-santan-800 dark:bg-santan-900"
            >
              <div className="relative">
                {b.image ? (
                  <MediaImage media={{ ...b.image, alt: "" }} sizes="(min-width: 1024px) 300px, 50vw" className="aspect-[4/3] w-full object-cover" />
                ) : (
                  <div className="aspect-[4/3] w-full bg-santan-100 dark:bg-santan-800" />
                )}
                <SponsoredTag banner={b} />
              </div>
              <p className="line-clamp-2 p-3 text-sm leading-snug font-bold text-gula-900 group-hover:underline dark:text-coconut">{b.title}</p>
            </TapLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Promotions pinned to the top of a news section (e.g. a festival or a shop's event on the Events page) for their dates.
 * Always labelled, with the last day shown when there is one.
 */
export function PinnedPromotions({ banners }: { banners: PublicBanner[] }) {
  const t = useT();
  const tc = useTitleCase();
  const lang = useLang();
  const seen = useCountViews<HTMLElement>(banners.map((b) => b.id));
  if (!banners.length) return null;
  const single = banners.length === 1;
  return (
    <section ref={seen} className="pinned-promotions flex flex-col gap-3" aria-labelledby="pinned-promotions-title">
      <h2 id="pinned-promotions-title" className="inline-flex items-center gap-2 text-xs font-black tracking-widest text-satay-700 uppercase dark:text-satay-400">
        <Pin className="size-4" aria-hidden />
        {tc(t("Promoted"))}
      </h2>
      <ul className={`grid gap-4 ${single ? "" : "sm:grid-cols-2"} ${banners.length > 2 ? "lg:grid-cols-3" : ""}`}>
        {banners.map((b) => {
          const Icon = tapIcon(b.action);
          return (
            <li key={b.id} className="pinned-promotion min-w-0">
              <TapLink
                href={b.href}
                action={b.action}
                onTap={() => countTap("banners", b.id)}
                className={`group flex h-full overflow-hidden rounded-card border-2 border-marigold-300 bg-marigold-50 hover:border-marigold-400 dark:border-gula-700 dark:bg-gula-900 ${single ? "flex-col sm:flex-row" : "flex-col"}`}
              >
                <div className={`relative shrink-0 ${single ? "sm:w-2/5" : ""}`}>
                  {b.image ? (
                    <MediaImage media={{ ...b.image, alt: "" }} sizes="(min-width: 1024px) 480px, 100vw" className="aspect-video size-full object-cover" />
                  ) : (
                    <div className="aspect-video w-full bg-santan-100 dark:bg-santan-800" />
                  )}
                  <SponsoredTag banner={b} />
                </div>
                <div className="flex flex-1 flex-col gap-1.5 p-4 sm:p-5">
                  {b.ends_at ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-satay-700 dark:text-satay-400">
                      <CalendarClock className="size-3.5" aria-hidden />
                      {t("Until {date}", { date: formatDate(b.ends_at, lang) })}
                    </span>
                  ) : null}
                  <h3 className="font-display text-xl leading-snug font-black text-gula-900 dark:text-coconut">{b.title}</h3>
                  {b.subtitle ? <p className="text-sm text-santan-700 dark:text-santan-300">{b.subtitle}</p> : null}
                  {b.href ? (
                    <span className="mt-auto inline-flex items-center gap-1.5 pt-2 text-sm font-extrabold text-pandan-700 group-hover:underline dark:text-pandan-300">
                      {b.button_label ?? tapLabel(b.action, t)}
                      <Icon className="size-4" aria-hidden />
                    </span>
                  ) : null}
                </div>
              </TapLink>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
