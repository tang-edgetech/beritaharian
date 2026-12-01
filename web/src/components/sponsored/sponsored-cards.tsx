"use client";

import { useT } from "@/i18n/client";
import { ImagePlaceholder, MediaImage } from "@/components/news/media-image";
import { SectorChip, SponsoredLabel, Stars } from "@/components/places/place-bits";
import { placeHref } from "@/lib/place-links";
import type { SponsoredItem } from "@cendol/api-client";
import { MapPin, Megaphone } from "lucide-react";
import type { ReactNode } from "react";
import { SponsoredLink } from "./sponsored-link";

/*
  Paid placements. They always carry a "Sponsored" label and sit in their own box,
  never inside the normal list of places or on the map, so paying never changes the order.
  Client components, so the owner's Promote tab can use them as a preview; server pages render them as usual.
*/

function PlaceLink({ item, preview, className, children }: { item: SponsoredItem; preview: boolean; className: string; children: ReactNode }) {
  if (preview) return <span className={className}>{children}</span>;
  return (
    <SponsoredLink placementId={item.id} href={placeHref(item.place.sector?.slug, item.place.slug)} className={className}>
      {children}
    </SponsoredLink>
  );
}

/** One sponsored place, styled like a place card but clearly marked. */
export function SponsoredCard({ item, preview = false }: { item: SponsoredItem; preview?: boolean }) {
  const place = item.place;
  return (
    <article className="sponsored-card group relative flex gap-3 rounded-card border border-marigold-300 bg-marigold-50 p-3 hover:shadow-md dark:border-gula-700 dark:bg-gula-900">
      <div className="sponsored-card-image size-20 shrink-0 overflow-hidden rounded-xl sm:size-24">
        {place.cover ? <MediaImage media={place.cover} sizes="96px" className="size-full object-cover" /> : <ImagePlaceholder className="size-full" />}
      </div>
      <div className="sponsored-card-body flex min-w-0 flex-1 flex-col gap-1">
        <div className="sponsored-card-chips flex flex-wrap items-center gap-1.5">
          <SponsoredLabel />
          <SectorChip sector={place.sector} />
        </div>
        <h3 className="sponsored-card-title font-display text-lg leading-snug font-black text-gula-900 dark:text-coconut">
          <PlaceLink item={item} preview={preview} className="sponsored-card-link after:absolute after:inset-0 hover:underline">
            {place.name}
          </PlaceLink>
        </h3>
        {item.headline ? <p className="sponsored-card-headline text-sm break-words text-santan-700 dark:text-santan-200">{item.headline}</p> : null}
        <div className="sponsored-card-meta flex flex-wrap items-center gap-x-2 text-sm text-santan-600 dark:text-santan-300">
          {place.rating_count ? (
            <>
              <Stars value={place.rating_avg} />
              <span className="font-bold tabular-nums">{place.rating_avg.toFixed(1)}</span>
              <span>({place.rating_count})</span>
            </>
          ) : null}
          {place.area ? (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden />
              {place.area.name}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}

/** Sponsored cards in their own labelled box (one or two side by side). */
export function SponsoredCards({ items, label, className }: { items: SponsoredItem[]; label: string; className?: string }) {
  if (!items.length) return null;
  return (
    <section className={`sponsored-cards flex flex-col gap-2 ${className ?? ""}`} aria-label={label}>
      <div className={`sponsored-cards-list grid gap-3 ${items.length > 1 ? "sm:grid-cols-2" : ""}`}>
        {items.map((item) => (
          <SponsoredCard key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}

/** Short paid shout-outs from local businesses, one line each. */
export function ShoutoutStrip({ items, className, preview = false }: { items: SponsoredItem[]; className?: string; preview?: boolean }) {
  const t = useT();
  if (!items.length) return null;
  return (
    <section className={`shoutout-strip ${className ?? ""}`} aria-label={preview ? t("Preview of your shout-out") : t("Sponsored shout-outs from local businesses")}>
      <div className="shoutout-strip-box flex flex-col gap-2 rounded-card border border-marigold-300 bg-marigold-50 px-4 py-3 sm:flex-row sm:items-start sm:gap-4 dark:border-gula-700 dark:bg-gula-900">
        <span className="shoutout-strip-label inline-flex shrink-0 items-center gap-1.5">
          <Megaphone className="size-4 text-gula-700 dark:text-marigold-300" aria-hidden />
          <SponsoredLabel />
        </span>
        <ul className="shoutout-strip-list flex min-w-0 flex-1 flex-col gap-1.5">
          {items.slice(0, 4).map((item) => (
            <li key={item.id} className="shoutout-item min-w-0 text-sm break-words">
              <PlaceLink item={item} preview={preview} className="shoutout-link group inline text-gula-900 dark:text-coconut">
                <span className="font-bold group-hover:underline">{item.place.name}</span>
                {item.headline ? <span className="text-santan-700 dark:text-santan-200">: {item.headline}</span> : null}
              </PlaceLink>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
