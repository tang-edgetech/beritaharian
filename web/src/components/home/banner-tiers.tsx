"use client";

import { MediaImage } from "@/components/news/media-image";
import { useT, useTitleCase } from "@/i18n/client";
import type { PublicBanner } from "@cendol/api-client";
import { Megaphone } from "lucide-react";
import { countTap, TapLink, tapIcon, tapLabel } from "./tap-link";

function SponsoredTag({ banner }: { banner: PublicBanner }) {
  const t = useT();
  const tc = useTitleCase();
  return banner.is_sponsored ? (
    <span className="sponsored-tag absolute top-2 left-2 rounded-full bg-white/90 px-2 py-0.5 text-xs font-bold text-gula-900">{tc(t("Sponsored"))}</span>
  ) : null;
}

/**
 * Standard banners: a strip of picture cards under the top stories.
 * Phones swipe through them; wider screens see them side by side, three to a row.
 */
export function StandardBanners({ banners }: { banners: PublicBanner[] }) {
  const t = useT();
  if (!banners.length) return null;
  return (
    <section className="banner-cards site-container" aria-label={t("Featured offers")}>
      <ul className="banner-cards-track -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain px-4 no-scrollbar sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3">
        {banners.map((b) => {
          const Icon = tapIcon(b.action);
          return (
            <li key={b.id} className="banner-card w-[85%] shrink-0 snap-start sm:w-auto">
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
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Basic banners: small picture tiles in a "Promotions" row further down the home page. */
export function BasicBanners({ banners }: { banners: PublicBanner[] }) {
  const t = useT();
  const tc = useTitleCase();
  if (!banners.length) return null;
  return (
    <section className="banner-tiles site-container flex flex-col gap-4" aria-labelledby="banner-tiles-title">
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
