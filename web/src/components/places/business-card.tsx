"use client";

import { ImagePlaceholder, MediaImage } from "@/components/news/media-image";
import Link from "@/components/site/link";
import { useT } from "@/i18n/client";
import { plural } from "@/i18n/translate";
import { businessHref } from "@/lib/place-links";
import type { BusinessCard } from "@cendol/api-client";
import { BadgeCheck, MapPin } from "lucide-react";
import { SectorChip, Stars, SupporterBadge } from "./place-bits";

/** A business in the directory: its picture, logo, name, what it does, rating and where its branches are. Opens its business page. */
export function BusinessCardItem({ card }: { card: BusinessCard }) {
  const t = useT();
  const picture = card.photo ?? card.logo;
  return (
    <article className="business-card group relative flex h-full flex-col overflow-hidden rounded-card border border-santan-200 bg-white transition-shadow hover:shadow-lg dark:border-santan-800 dark:bg-santan-900">
      <div className="business-card-photo relative aspect-[16/9] overflow-hidden bg-santan-100 dark:bg-santan-800">
        {picture ? <MediaImage media={picture} sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw" className="size-full object-cover transition-transform duration-500 group-hover:scale-105" /> : <ImagePlaceholder className="size-full" />}
        {card.logo && card.photo ? (
          <MediaImage media={card.logo} sizes="48px" className="absolute bottom-2 left-3 size-12 rounded-xl border-2 border-white bg-white object-cover shadow" />
        ) : null}
      </div>
      <div className="business-card-body flex flex-1 flex-col gap-1.5 p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <SectorChip sector={card.sector} />
          {card.is_supporter ? <SupporterBadge /> : null}
        </div>
        <h3 className="font-display text-lg leading-snug font-black text-gula-900 dark:text-coconut">
          <Link href={businessHref(card.slug)} className="business-card-link after:absolute after:inset-0 hover:underline">
            {card.name}
          </Link>
          {card.is_claimed ? <BadgeCheck className="ml-1 inline size-4 text-pandan-600" aria-label={t("Run by the owner")} /> : null}
        </h3>
        {card.summary ? <p className="line-clamp-2 text-sm text-santan-600 dark:text-santan-300">{card.summary}</p> : null}
        <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-sm">
          {card.rating_count ? (
            <>
              <Stars value={card.rating_avg} />
              <span className="font-bold tabular-nums">{card.rating_avg.toFixed(1)}</span>
              <span className="text-santan-500">({card.rating_count})</span>
            </>
          ) : (
            <span className="text-santan-500">{t("No reviews yet")}</span>
          )}
        </div>
        <p className="flex items-center gap-1 truncate text-sm text-santan-600 dark:text-santan-300">
          <MapPin className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{card.branch_count > 1 ? `${plural(t, card.branch_count, "{count} branch", "{count} branches")} · ${card.areas.join(", ")}` : (card.areas[0] ?? "Melaka")}</span>
        </p>
      </div>
    </article>
  );
}
