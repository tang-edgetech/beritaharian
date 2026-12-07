import { ImagePlaceholder, MediaImage } from "@/components/news/media-image";
import Link from "@/components/site/link";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import { placeHref } from "@/lib/place-links";
import { getFeaturedPlaces } from "@/lib/places";
import { siteHref } from "@/lib/site-links";
import { Globe, MapPin, Sparkles } from "lucide-react";
import { SectorChip, Stars } from "./place-bits";

/*
  The labelled Featured strip: a perk of the Premium and Signature plans. It sits in its own box above
  the normal content and never changes the order of normal lists, search or the map. Higher tiers come
  first; the server shuffles each tier every hour so businesses on the same plan take turns at the front.
*/
/** `compact` is for narrow columns (the list beside the map): two cards across at most. */
export async function FeaturedStrip({ sector, limit = 8, compact = false, className }: { sector?: string; limit?: number; compact?: boolean; className?: string }) {
  const [places, t, tc] = await Promise.all([getFeaturedPlaces(sector), getServerT(), getServerTitleCase()]);
  const shown = places.slice(0, limit);
  if (!shown.length) return null;

  return (
    <section className={`featured-strip flex flex-col gap-3 rounded-3xl border border-marigold-300 bg-marigold-50 p-4 sm:p-5 dark:border-gula-700 dark:bg-gula-950 ${className ?? ""}`} aria-labelledby="featured-strip-title">
      <div className="featured-strip-header flex flex-wrap items-center justify-between gap-2">
        <h2 id="featured-strip-title" className="inline-flex items-center gap-2 font-display text-xl font-black text-gula-900 dark:text-coconut">
          <Sparkles className="size-5 text-marigold-600 dark:text-marigold-300" aria-hidden />
          {tc(t("Featured"))}
        </h2>
        <p className="featured-strip-note text-xs text-santan-600 dark:text-santan-300" title={t("Businesses on our Premium and Signature plans. Featuring never changes rankings, search results or reviews.")}>
          {t("Paid feature. Normal lists stay fair.")}
        </p>
      </div>
      <ul className={`featured-strip-list grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 ${compact ? "is-compact" : "lg:grid-cols-4"}`}>
        {shown.map((place) => (
          <li key={place.slug} className={`featured-place featured-tier-${place.tier} group relative flex flex-col overflow-hidden rounded-card border border-marigold-200 bg-white hover:shadow-md dark:border-gula-800 dark:bg-santan-900`}>
            <div className="featured-place-image aspect-[16/10] overflow-hidden bg-santan-100 dark:bg-santan-800">
              {place.photo ?? place.logo ? (
                <MediaImage media={(place.photo ?? place.logo)!} sizes="(min-width: 1024px) 25vw, (min-width: 420px) 50vw, 100vw" className="size-full object-cover transition-transform group-hover:scale-105" />
              ) : (
                <ImagePlaceholder className="size-full" />
              )}
            </div>
            <div className="featured-place-body flex flex-1 flex-col gap-1.5 p-3">
              <SectorChip sector={place.sector} />
              <h3 className="font-display text-base leading-snug font-black text-gula-900 dark:text-coconut">
                <Link href={placeHref(place.sector?.slug, place.slug)} className="featured-place-link after:absolute after:inset-0 hover:underline">
                  {place.name}
                </Link>
              </h3>
              <div className="featured-place-meta flex flex-wrap items-center gap-x-2 text-sm text-santan-600 dark:text-santan-300">
                {place.rating_count && place.rating_avg ? (
                  <span className="inline-flex items-center gap-1">
                    <Stars value={place.rating_avg} />
                    <span className="font-bold tabular-nums">{place.rating_avg.toFixed(1)}</span>
                  </span>
                ) : null}
                {place.area ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3.5" aria-hidden />
                    {place.area}
                  </span>
                ) : null}
              </div>
              {place.has_website ? (
                <Link
                  href={siteHref(place.slug)}
                  className="featured-place-website relative z-10 mt-auto inline-flex items-center gap-1 self-start text-sm font-bold text-pandan-700 hover:underline dark:text-pandan-300"
                  title={t("Visit {name}'s website", { name: place.name })}
                >
                  <Globe className="size-3.5" aria-hidden />
                  {tc(t("Visit website"))}
                </Link>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
