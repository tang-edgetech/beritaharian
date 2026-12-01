import type { AdminPlacement } from "@cendol/api-client";
import { ImageIcon, MapPin, Megaphone, Star } from "lucide-react";

function SponsoredLabel() {
  return (
    <span className="sponsored-label rounded-full bg-gula-900 px-2 py-0.5 text-[0.68rem] font-bold tracking-wide text-coconut uppercase dark:bg-marigold-300 dark:text-gula-900">
      Sponsored
    </span>
  );
}

/** Roughly how the booking looks on the public site. Paid placements always carry a "Sponsored" label. */
export function PlacementPreview({ placement, headline }: { placement: AdminPlacement; headline?: string | null }) {
  const place = placement.place;
  const name = place?.name ?? placement.business?.name ?? "Place name";
  const text = headline ?? placement.headline;
  const sector = place?.sector?.name ?? placement.sector?.name;
  // a booking for one area shows in that area; otherwise the place's own area
  const area = placement.area ?? place?.area;
  const cover = place?.cover?.thumb ?? place?.cover?.card ?? null;

  if (placement.slot?.kind === "shoutout") {
    return (
      <div className="placement-preview is-shoutout flex flex-col gap-2 rounded-xl border border-marigold-300 bg-marigold-50 px-4 py-3 sm:flex-row sm:items-start sm:gap-4 dark:border-gula-700 dark:bg-gula-900">
        <span className="placement-preview-label inline-flex shrink-0 items-center gap-1.5">
          <Megaphone className="size-4 text-gula-700 dark:text-marigold-300" aria-hidden />
          <SponsoredLabel />
        </span>
        <p className="placement-preview-line min-w-0 text-sm text-gula-900 dark:text-coconut">
          <span className="font-bold">{name}</span>
          {text ? <span className="text-santan-700 dark:text-santan-200">: {text}</span> : <span className="text-muted-foreground italic">: no text yet</span>}
        </p>
      </div>
    );
  }

  return (
    <article className="placement-preview is-card flex gap-3 rounded-xl border border-marigold-300 bg-marigold-50 p-3 dark:border-gula-700 dark:bg-gula-900">
      <div className="placement-preview-image grid size-20 shrink-0 place-items-center overflow-hidden rounded-xl bg-santan-100 text-santan-400 sm:size-24 dark:bg-santan-800">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element -- photos come from the API's media folder
          <img src={cover} alt={place?.cover?.alt ?? ""} className="placement-preview-cover size-full object-cover" />
        ) : (
          <ImageIcon className="size-6" aria-hidden />
        )}
      </div>
      <div className="placement-preview-body flex min-w-0 flex-1 flex-col gap-1">
        <div className="placement-preview-chips flex flex-wrap items-center gap-1.5">
          <SponsoredLabel />
          {sector ? <span className="placement-preview-sector rounded-full border px-2 py-0.5 text-xs">{sector}</span> : null}
        </div>
        <h3 className="placement-preview-title text-lg leading-snug font-black text-gula-900 dark:text-coconut">{name}</h3>
        {text ? <p className="placement-preview-headline text-sm text-santan-700 dark:text-santan-200">{text}</p> : null}
        <p className="placement-preview-meta flex flex-wrap items-center gap-x-2 text-sm text-santan-600 dark:text-santan-300">
          {place?.rating_count ? (
            <span className="placement-preview-rating inline-flex items-center gap-1">
              <Star className="size-3.5 fill-marigold-400 text-marigold-400" aria-hidden />
              <span className="font-bold tabular-nums">{place.rating_avg.toFixed(1)}</span>
              <span>({place.rating_count})</span>
            </span>
          ) : null}
          {area ? (
            <span className="placement-preview-area inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden />
              {area.name}
            </span>
          ) : null}
        </p>
      </div>
    </article>
  );
}
