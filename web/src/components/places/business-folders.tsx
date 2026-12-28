"use client";

import { FolderCard } from "@/components/design/folder-card";
import { CATEGORY_BOLD, shareTones, type BoldTone } from "@/components/design/tones";
import { MediaImage } from "@/components/news/media-image";
import { useT } from "@/i18n/client";
import { plural } from "@/i18n/translate";
import { businessHref, distanceText } from "@/lib/place-links";
import type { BusinessCard, PlaceCard } from "@cendol/api-client";
import { BadgeCheck, MapPin, Star } from "lucide-react";
import { SupporterBadge } from "./place-bits";

type Card = BusinessCard | PlaceCard;

/** One business as a folder card: what it is, its name, how people rate it and where. Opens its own page. */
function BusinessFolder({ card, tone, alt, as }: { card: Card; tone: BoldTone; alt: boolean; as?: "h2" | "h3" }) {
  const t = useT();
  const picture = card.photo ?? card.logo;
  // a place card is one branch (it knows its hours and distance); a business card covers them all
  const place = "address" in card ? card : null;
  const area = "areas" in card ? card.areas.join(", ") : (card.area?.name ?? card.address);
  const branches = card.branch_count ?? 0;
  const distance = distanceText(t, place?.distance_m);
  return (
    <FolderCard
      as={as}
      className="business-folder flex-1"
      href={businessHref(card.slug)}
      title={card.name}
      tone={tone}
      alt={alt}
      media={picture ? <MediaImage media={picture} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" /> : null}
      text={card.summary}
      eyebrow={
        <>
          {card.sector ? <span>{card.sector.name}</span> : null}
          {card.is_claimed ? (
            <span className="inline-flex items-center gap-1">
              <BadgeCheck className="size-4" aria-hidden />
              {t("Run by the owner")}
            </span>
          ) : null}
          {card.is_supporter ? <SupporterBadge /> : null}
        </>
      }
      footer={
        <div className="flex flex-col gap-1">
          <p className="flex items-center gap-1.5 font-semibold">
            <Star className={`size-4 shrink-0 ${card.rating_count ? "fill-current" : ""}`} aria-hidden />
            {card.rating_count ? (
              <span className="tabular-nums">
                {t("{rating} out of 5 stars", { rating: card.rating_avg.toFixed(1) })} ({card.rating_count})
              </span>
            ) : (
              t("Be the first to review")
            )}
          </p>
          <p className="flex items-center gap-1.5">
            <MapPin className="size-4 shrink-0" aria-hidden />
            <span className="min-w-0 break-words">{[area || "Melaka", branches > 1 ? plural(t, branches, "{count} branch", "{count} branches") : null, distance].filter(Boolean).join(" · ")}</span>
          </p>
          {place?.hours_today ? <p className={place.open_now ? "font-semibold" : ""}>{place.hours_today}</p> : null}
        </div>
      }
    />
  );
}

/** Businesses side by side, three to a row. In one category every card has the same colour, so there the colours take turns (`mixColours`). */
export function BusinessFolders({ cards, mixColours = false, as }: { cards: Card[]; mixColours?: boolean; as?: "h2" | "h3" }) {
  const tones = shareTones(cards.map((c) => CATEGORY_BOLD[c.sector?.color ?? "marigold"]), mixColours);
  return (
    <ul className="business-folders rise-list grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
      {cards.map((card, index) => (
        <li key={card.id} className="flex min-w-0">
          <BusinessFolder card={card} as={as} {...tones[index]} />
        </li>
      ))}
    </ul>
  );
}
