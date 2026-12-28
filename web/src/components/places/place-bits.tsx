"use client";

import type { CategoryColor, PlaceCard as PlaceCardData, SectorRef } from "@cendol/api-client";
import {
  AirVent,
  BedDouble,
  BookOpen,
  Bug,
  CakeSlice,
  Car,
  CarFront,
  Cctv,
  ChefHat,
  Church,
  Coffee,
  Croissant,
  DoorOpen,
  Dumbbell,
  Gift,
  GraduationCap,
  Hammer,
  HeartHandshake,
  House,
  KeyRound,
  Landmark,
  MapPin,
  PaintRoller,
  PawPrint,
  Pill,
  Printer,
  Scissors,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  ShoppingBasket,
  Smartphone,
  Smile,
  Sofa,
  Soup,
  Sparkles,
  Star,
  Stethoscope,
  Store,
  Tent,
  Trees,
  Utensils,
  WashingMachine,
  Watch,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import Link from "@/components/site/link";
import { toneFor } from "../news/category-tone";
import { ImagePlaceholder, MediaImage } from "../news/media-image";
import { useT, useTitleCase } from "@/i18n/client";
import { plural } from "@/i18n/translate";
import { businessHref, distanceText } from "@/lib/place-links";

/* Small pieces shared by place lists, the map card and the place page. Client components (for the reader's language), rendered on the server too. */

const ICONS: Record<string, LucideIcon> = {
  utensils: Utensils,
  "bed-double": BedDouble,
  landmark: Landmark,
  "shopping-bag": ShoppingBag,
  wrench: Wrench,
  stethoscope: Stethoscope,
  store: Store,
  "chef-hat": ChefHat,
  coffee: Coffee,
  croissant: Croissant,
  soup: Soup,
  "cake-slice": CakeSlice,
  house: House,
  trees: Trees,
  dumbbell: Dumbbell,
  "book-open": BookOpen,
  "shopping-basket": ShoppingBasket,
  hammer: Hammer,
  smartphone: Smartphone,
  shirt: Shirt,
  zap: Zap,
  "air-vent": AirVent,
  car: Car,
  sparkles: Sparkles,
  "washing-machine": WashingMachine,
  scissors: Scissors,
  "graduation-cap": GraduationCap,
  printer: Printer,
  pill: Pill,
  smile: Smile,
  "paw-print": PawPrint,
  church: Church,
  "car-front": CarFront,
  cctv: Cctv,
  "door-open": DoorOpen,
  gift: Gift,
  "key-round": KeyRound,
  "paint-roller": PaintRoller,
  sofa: Sofa,
  tent: Tent,
  watch: Watch,
  bug: Bug,
};

export function SectorIcon({ icon, className }: { icon: string | undefined; className?: string }) {
  const Icon = ICONS[icon ?? "store"] ?? Store;
  return <Icon className={className} aria-hidden />;
}

/** Five stars, filled to the rating. The number is spoken; the stars are decoration. */
export function Stars({ value, size = "sm", label = true }: { value: number; size?: "sm" | "md" | "lg"; label?: boolean }) {
  const px = size === "lg" ? "size-6" : size === "md" ? "size-5" : "size-4";
  const t = useT();
  const rounded = Math.round(value * 2) / 2;
  return (
    <span className="star-rating inline-flex items-center gap-0.5" role="img" aria-label={label ? t("{rating} out of 5 stars", { rating: value.toFixed(1) }) : undefined} aria-hidden={label ? undefined : true}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className="star-rating-star relative inline-flex">
          <Star className={`${px} text-santan-300 dark:text-santan-700`} aria-hidden />
          {rounded >= n - 0.5 ? (
            <span className={`absolute inset-0 overflow-hidden ${rounded >= n ? "w-full" : "w-1/2"}`}>
              <Star className={`${px} fill-marigold-400 text-marigold-500`} aria-hidden />
            </span>
          ) : null}
        </span>
      ))}
    </span>
  );
}

export function SectorChip({ sector }: { sector: SectorRef | null }) {
  if (!sector) return null;
  const tone = toneFor(sector.color);
  return (
    <span className={`sector-chip inline-flex h-6 items-center gap-1 rounded-full px-2 text-xs font-bold ${tone.chip}`}>
      <SectorIcon icon={sector.icon} className="size-3.5" />
      {sector.name}
    </span>
  );
}

export function OpenNowLine({ open, label }: { open: boolean | null; label: string | null }) {
  const t = useT();
  if (open === null || !label) return <span className="open-now-line is-unknown text-sm text-santan-500">{t("Hours not given")}</span>;
  return (
    <span className={`open-now-line text-sm font-semibold ${open ? "is-open text-pandan-700 dark:text-pandan-300" : "is-closed text-satay-700 dark:text-satay-400"}`}>{label}</span>
  );
}

export function VerifiedVisit() {
  const t = useT();
  const tc = useTitleCase();
  return (
    <span className="verified-visit-badge inline-flex items-center gap-1 rounded-full bg-pandan-100 px-2 py-0.5 text-xs font-bold text-pandan-800 dark:bg-pandan-900 dark:text-pandan-100">
      <ShieldCheck className="size-3.5" aria-hidden />
      {tc(t("Verified visit"))}
    </span>
  );
}

/**
 * Shown on places whose plan supports Cendol Satay. It only says thank you: it never changes the order of places or reviews.
 */
export function SupporterBadge({ className }: { className?: string }) {
  const t = useT();
  const tc = useTitleCase();
  return (
    <span
      className={`supporter-badge inline-flex h-6 items-center gap-1 rounded-full bg-gula-100 px-2 text-xs font-bold text-gula-800 dark:bg-gula-800 dark:text-marigold-100 ${className ?? ""}`}
      title={t("This business pays for a plan that helps keep Cendol Satay running. It doesn't change rankings or reviews.")}
    >
      <HeartHandshake className="size-3.5" aria-hidden />
      {tc(t("Supporting business"))}
    </span>
  );
}

/** The "Sponsored" label every paid card and shout-out carries. */
export function SponsoredLabel({ className }: { className?: string }) {
  const t = useT();
  return (
    <span
      className={`sponsored-label inline-flex h-5 items-center rounded bg-gula-900 px-1.5 text-[0.6875rem] font-black tracking-wider text-coconut uppercase dark:bg-marigold-400 dark:text-gula-900 ${className ?? ""}`}
      title={t("Paid for by the business. Sponsored spots never change rankings or reviews.")}
    >
      {t("Sponsored")}
    </span>
  );
}

/** One place in a list. `selected` is set when its pin is chosen on the map. */
export function PlaceCardItem({ card, selected = false, compact = false }: { card: PlaceCardData; selected?: boolean; compact?: boolean }) {
  const t = useT();
  const image = card.photo ?? card.logo;
  const distance = distanceText(t, card.distance_m);
  return (
    <article
      id={`place-${card.id}`}
      className={[
        "place-card group relative flex gap-3 rounded-card border bg-white p-3 transition-shadow dark:bg-santan-900",
        selected ? "is-selected border-pandan-500 shadow-md ring-2 ring-pandan-200 dark:ring-pandan-900" : "border-santan-200 hover:shadow-md dark:border-santan-800",
      ].join(" ")}
    >
      <div className={`place-card-image shrink-0 overflow-hidden rounded-xl ${compact ? "size-20" : "size-24 sm:size-28"}`}>
        {image ? <MediaImage media={image} sizes="112px" className="size-full object-cover" /> : <ImagePlaceholder className="size-full" />}
      </div>
      <div className="place-card-body flex min-w-0 flex-1 flex-col gap-1">
        <div className="place-card-chips flex flex-wrap items-center gap-1.5">
          <SectorChip sector={card.sector} />
          {card.is_supporter ? <SupporterBadge /> : null}
        </div>
        <h3 className="place-card-title font-display text-lg leading-snug font-black text-gula-900 dark:text-coconut">
          <Link href={businessHref(card.slug)} className="place-card-link after:absolute after:inset-0 hover:underline">
            {card.name}
          </Link>
        </h3>
        <div className="place-card-rating flex flex-wrap items-center gap-x-2 text-sm">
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
        <OpenNowLine open={card.open_now} label={card.hours_today} />
        <p className="place-card-where flex items-center gap-1 truncate text-sm text-santan-600 dark:text-santan-300">
          <MapPin className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{[card.branch_label, card.area?.name ?? card.address].filter(Boolean).join(" · ")}</span>
          {(card.branch_count ?? 0) > 1 ? <span className="shrink-0 font-semibold">· {plural(t, card.branch_count ?? 0, "{count} branch", "{count} branches")}</span> : null}
          {distance ? <span className="shrink-0 font-semibold text-gula-900 dark:text-coconut">· {distance}</span> : null}
        </p>
      </div>
    </article>
  );
}

export const toneOf = (color: CategoryColor | undefined | null): CategoryColor => color ?? "marigold";
