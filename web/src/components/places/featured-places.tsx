import type { FeaturedPlace } from "@cendol/api-client";
import { ChevronRight, Star } from "lucide-react";
import Link from "@/components/site/link";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import { placeHref } from "@/lib/place-links";
import { ImagePlaceholder, MediaImage } from "../news/media-image";

/** The businesses a story features, each a small card linking to its page. */
export async function FeaturedPlaces({ places }: { places: FeaturedPlace[] }) {
  if (!places.length) return null;
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  return (
    <section className="featured-places flex flex-col gap-3" aria-labelledby="featured-places-title">
      <h2 id="featured-places-title" className="font-display text-lg font-extrabold text-gula-900 dark:text-coconut">
        {places.length > 1 ? tc(t("Places in this story")) : tc(t("Place in this story"))}
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {places.map((place) => {
          const image = place.photo ?? place.logo;
          return (
            <li key={place.slug}>
              <Link href={placeHref(place.sector?.slug, place.slug)} className="featured-place group flex items-center gap-3 rounded-card border border-santan-200 bg-white p-3 hover:shadow-md dark:border-santan-800 dark:bg-santan-900">
                {image ? <MediaImage media={image} sizes="64px" className="size-16 shrink-0 rounded-lg object-cover" /> : <ImagePlaceholder className="size-16 shrink-0 rounded-lg" />}
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate font-display font-extrabold text-gula-900 group-hover:underline dark:text-coconut">{place.name}</span>
                  <span className="truncate text-xs text-santan-500">{[place.sector?.name, place.area].filter(Boolean).join(" · ")}</span>
                  {place.rating_count ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold">
                      <Star className="size-3.5 fill-marigold-400 text-marigold-400" aria-hidden />
                      {place.rating_avg?.toFixed(1)} <span className="font-normal text-santan-500">({place.rating_count})</span>
                    </span>
                  ) : null}
                </span>
                <ChevronRight className="size-4 shrink-0 text-santan-400" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
