import { SwipeRow } from "@/components/site/swipe-row";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import { getGoogleSummary } from "@/lib/places";
import { ExternalLink, Star } from "lucide-react";

/**
 * The place's Google Maps rating and a few Google photos, for places our team linked to Google.
 * Shown as Google's, with each photographer credited and a link back to Google Maps (Google's terms).
 * Left out entirely when the place isn't linked or Google doesn't answer.
 */
export async function GoogleSummary({ slug }: { slug: string }) {
  const [google, t, tc] = await Promise.all([getGoogleSummary(slug), getServerT(), getServerTitleCase()]);
  if (!google || (google.rating === null && !google.photos.length)) return null;

  return (
    <section className="place-google flex flex-col gap-3" aria-labelledby="google-title">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-gula-900 pb-1 dark:border-santan-200">
        <h2 id="google-title" className="font-display text-xl font-black">
          {tc(t("On Google Maps"))}
        </h2>
        {google.maps_url ? (
          <a href={google.maps_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-bold text-pandan-700 hover:underline dark:text-pandan-300">
            {tc(t("See on Google Maps"))}
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
        ) : null}
      </div>
      {google.rating !== null ? (
        <p className="google-rating flex flex-wrap items-center gap-2">
          <Star className="size-5 fill-marigold-400 text-marigold-500" aria-hidden />
          <span className="text-2xl font-black">{google.rating.toFixed(1)}</span>
          <span className="text-santan-600 dark:text-santan-300">{t("from {count} Google reviews", { count: (google.rating_count ?? 0).toLocaleString("en-MY") })}</span>
        </p>
      ) : null}
      {google.photos.length ? (
        <SwipeRow
          label={t("Photos")}
          free
          gap={8}
          listClassName="google-photos flex gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:overflow-visible"
          slideClassName="w-40 sm:w-auto"
          items={google.photos.map((p) => ({
            key: p.url,
            node: (
            <div className="flex flex-col gap-1">
              {/* Google's own photo links: not resized by us, and not cached past what Google allows */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="" loading="lazy" referrerPolicy="no-referrer" className="aspect-[4/3] w-full rounded-xl object-cover" />
              <span className="truncate text-xs text-santan-500">
                {p.authors.length
                  ? p.authors.map((a, i) => (
                      <span key={`${a.name}-${i}`}>
                        {i ? ", " : ""}
                        {a.url ? (
                          <a href={a.url} target="_blank" rel="noreferrer" className="hover:underline">
                            {a.name}
                          </a>
                        ) : (
                          a.name
                        )}
                      </span>
                    ))
                  : t("Google user")}
              </span>
            </div>
            ),
          }))}
        />
      ) : null}
      <p className="text-xs text-santan-500">{t("Rating and photos from Google. Our own reviews below come from visits we checked.")}</p>
    </section>
  );
}
