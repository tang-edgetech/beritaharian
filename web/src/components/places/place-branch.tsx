import { MediaImage } from "@/components/news/media-image";
import Link from "@/components/site/link";
import type { Translate } from "@/i18n/translate";
import { DAY_NAMES, businessHref, directionsUrl, osmUrl, pageAddress, telUrl } from "@/lib/place-links";
import type { CategoryColor, PlaceDetail, PlaceLocation } from "@cendol/api-client";
import { MapView } from "@cendol/map";
import { Clock, ImagePlus, MapPin, Navigation, Phone } from "lucide-react";
import { OpenNowLine } from "./place-bits";
import { ContactLink } from "./place-tracker";

/** One branch in full: address, directions, phone, the week's opening hours and its own map. */
export function BranchDetail({ location, name, slug, tone, t, tc }: { location: PlaceLocation; name: string; slug: string; tone?: CategoryColor; t: Translate; tc: (text: string) => string }) {
  const openDays = location.week.filter((d) => d.periods.length);
  return (
    <div id={`branch-${location.id}`} className="place-branch grid scroll-mt-36 gap-4 rounded-card border border-santan-200 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] dark:border-santan-800">
      <div className="flex min-w-0 flex-col gap-3">
        {location.label ? <h3 className="headline text-xl">{location.label}</h3> : null}
        <p className="flex gap-2">
          <MapPin className="mt-0.5 size-4 shrink-0 text-santan-500" aria-hidden />
          <span>
            {location.address}
            {location.postcode ? `, ${location.postcode}` : ""}
            {location.area ? (
              <>
                {" · "}
                <Link href={pageAddress("business", { area: location.area.slug })} className="font-semibold text-pandan-700 hover:underline dark:text-pandan-300">
                  {location.area.name}
                </Link>
              </>
            ) : null}
          </span>
        </p>
        <div className="flex flex-wrap gap-2">
          <ContactLink slug={slug} href={directionsUrl(location.latitude, location.longitude)} target="_blank" rel="noreferrer" className="branch-directions inline-flex h-9 items-center gap-1.5 rounded-full bg-pandan-700 px-4 text-sm font-bold text-white hover:bg-pandan-800">
            <Navigation className="size-4" aria-hidden />
            {tc(t("Directions"))}
          </ContactLink>
          <a href={osmUrl(location.latitude, location.longitude)} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-full border border-santan-300 px-3 text-sm font-semibold hover:bg-santan-100 dark:border-santan-700 dark:hover:bg-santan-800">
            {tc(t("Bigger map"))}
          </a>
          {location.phone ? (
            <ContactLink slug={slug} href={telUrl(location.phone)} className="branch-phone inline-flex h-9 items-center gap-1.5 rounded-full border border-santan-300 px-3 text-sm font-semibold hover:bg-santan-100 dark:border-santan-700 dark:hover:bg-santan-800">
              <Phone className="size-4" aria-hidden />
              {location.phone}
            </ContactLink>
          ) : null}
        </div>
        <div className="branch-hours flex flex-col gap-2">
          <p className="flex items-center gap-2">
            <Clock className="size-4 text-santan-500" aria-hidden />
            <OpenNowLine open={location.open_now} label={location.hours_today} />
          </p>
          {openDays.length ? (
            <table className="branch-week w-full max-w-sm text-sm">
              <caption className="sr-only">{t("Opening hours")}</caption>
              <tbody>
                {location.week.map((day) => (
                  <tr key={day.day} className="border-b border-dotted border-santan-200 last:border-b-0 dark:border-santan-800">
                    <th scope="row" className="py-1 pr-4 text-left font-semibold">
                      {DAY_NAMES[day.day] ? t(DAY_NAMES[day.day]) : day.name}
                    </th>
                    <td className="py-1 text-right tabular-nums">{day.periods.length ? day.periods.map((p) => p.label).join(", ") : <span className="text-santan-500">{t("Closed")}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
          {location.hours_note ? <p className="text-sm text-santan-600 dark:text-santan-300">{location.hours_note}</p> : null}
        </div>
      </div>
      <MapView
        loadingLabel={t("Loading map…")}
        label={t("Map showing {name}", { name: location.label ? `${name}, ${location.label}` : name })}
        pins={[{ id: location.id, latitude: location.latitude, longitude: location.longitude, label: name, tone: tone ?? "marigold" }]}
        center={{ latitude: location.latitude, longitude: location.longitude }}
        zoom={16}
        selectedId={location.id}
        className="branch-map h-56 rounded-xl sm:h-full sm:min-h-56"
      />
    </div>
  );
}

/** Photos readers sent and our team approved, credited by first name. */
export function VisitorPhotos({ place, t, tc }: { place: PlaceDetail; t: Translate; tc: (text: string) => string }) {
  const photos = place.community_photos ?? [];
  return (
    <section className="place-visitor-photos flex flex-col gap-3" aria-labelledby="visitor-photos-title">
      <div className="flex items-end justify-between gap-3 border-b-2 border-gula-900 pb-1 dark:border-santan-200">
        <h2 id="visitor-photos-title" className="headline text-2xl">
          {tc(t("Photos from visitors"))}
        </h2>
        <Link href={businessHref(place.slug, "add-photos")} className="inline-flex items-center gap-1 text-sm font-bold text-pandan-700 hover:underline dark:text-pandan-300">
          <ImagePlus className="size-4" aria-hidden />
          {tc(t("Add photos"))}
        </Link>
      </div>
      {photos.length ? (
        <ul className="visitor-photo-grid grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {photos.slice(0, 12).map((p) => (
            <li key={p.id}>
              <a href={p.large ?? p.card ?? "#"} target="_blank" rel="noreferrer" title={t("Open the full photo")} className="group relative block overflow-hidden rounded-xl">
                <MediaImage media={p} sizes="(min-width: 1024px) 15vw, (min-width: 640px) 30vw, 50vw" className="aspect-square w-full object-cover transition-transform group-hover:scale-105" />
                {p.credit || p.caption ? (
                  <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/70 to-transparent px-2 pt-6 pb-1.5 text-xs text-white">
                    {[p.caption, p.credit ? t("Photo: {name}", { name: p.credit }) : null].filter(Boolean).join(" · ")}
                  </span>
                ) : null}
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-card bg-santan-100 p-5 text-santan-600 dark:bg-santan-900 dark:text-santan-300">{t("No photos from visitors yet. Been here? Share what it looks like.")}</p>
      )}
    </section>
  );
}
