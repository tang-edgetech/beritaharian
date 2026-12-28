import { ImagePlaceholder, MediaImage } from "@/components/news/media-image";
import Link from "@/components/site/link";
import { SwipeRow } from "@/components/site/swipe-row";
import { plural, type Translate } from "@/i18n/translate";
import { placeHref, telUrl, webUrl, whatsappUrl } from "@/lib/place-links";
import type { PlaceDetail } from "@cendol/api-client";
import { AtSign, ExternalLink, Globe, MessageCircle, Phone } from "lucide-react";
import type { ReactNode } from "react";
import { Stars } from "./place-bits";
import { ContactLink } from "./place-tracker";

/*
  Pieces shared by a business's own page (/business/{slug}) and its place page (/places/{sector}/{slug}):
  the photo strip, the website button, the contact list and the rating summary.
*/

export function PhotoStrip({ place, t }: { place: PlaceDetail; t: Translate }) {
  const [first, ...rest] = place.photos;
  if (!first) {
    return <ImagePlaceholder className="place-photo-placeholder h-36 w-full rounded-card sm:h-48" />;
  }
  return (
    <div className="place-photos grid gap-2 sm:grid-cols-[2fr_1fr]">
      <MediaImage media={first} sizes="(min-width: 640px) 66vw, 100vw" priority className="aspect-[16/10] w-full rounded-card object-cover sm:aspect-auto sm:h-80" />
      {rest.length ? (
        <SwipeRow
          label={t("Photos")}
          free
          gap={8}
          listClassName="place-photos-more flex gap-2 overflow-x-auto sm:grid sm:grid-cols-2 sm:overflow-visible"
          slideClassName="w-40 sm:w-auto"
          items={rest.slice(0, 4).map((p) => ({
            key: p.id,
            node: (
              <a href={p.large ?? p.card ?? "#"} target="_blank" rel="noreferrer" title={t("Open the full photo")} className="block">
                <MediaImage media={p} sizes="(min-width: 640px) 16vw, 40vw" className="h-28 w-40 rounded-xl object-cover sm:h-[9.75rem] sm:w-full" />
              </a>
            ),
          }))}
        />
      ) : null}
    </div>
  );
}

export function RatingSummary({ place, t, tc }: { place: PlaceDetail; t: Translate; tc: (text: string) => string }) {
  const total = place.rating_count || 1;
  const subs = (Object.entries(place.sub_ratings) as [string, number | null][]).filter(([, v]) => v !== null);
  const labels: Record<string, string> = { service: tc(t("Service")), value: tc(t("Value for money")), cleanliness: tc(t("Cleanliness")) };
  return (
    <div className="rating-summary grid gap-6 py-3 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] sm:items-center">
      <div className="flex flex-col items-start gap-1">
        <span className="font-display text-5xl font-black tabular-nums">{place.rating_avg.toFixed(1)}</span>
        <Stars value={place.rating_avg} size="md" />
        <span className="text-sm text-santan-500">{plural(t, place.rating_count, "{count} review", "{count} reviews")}</span>
      </div>
      <ul className="rating-bars flex flex-col gap-1">
        {(["5", "4", "3", "2", "1"] as const).map((n) => (
          <li key={n} className="grid grid-cols-[1.5rem_minmax(0,1fr)_2rem] items-center gap-2 text-sm">
            <Link href={`${placeHref(place.sector?.slug, place.slug)}/reviews?rating=${n}`} className="font-semibold hover:underline" title={t("Show {stars}-star reviews", { stars: n })}>
              {n}★
            </Link>
            <meter className="rating-bar h-2.5 w-full" min={0} max={total} value={place.rating_breakdown[n]} aria-label={t("{count} {stars}-star reviews", { count: place.rating_breakdown[n], stars: n })} />
            <span className="text-right text-santan-500 tabular-nums">{place.rating_breakdown[n]}</span>
          </li>
        ))}
      </ul>
      {subs.length ? (
        <dl className="sub-ratings flex flex-col gap-1 text-sm">
          {subs.map(([key, value]) => (
            <div key={key} className="flex justify-between gap-3">
              <dt className="text-santan-600 dark:text-santan-300">{labels[key] ?? key}</dt>
              <dd className="font-bold tabular-nums">{value?.toFixed(1)}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}

/** Which button leads the profile: the owner's checked own website, or the business's landing page here. */
export function leadButton(place: PlaceDetail): "official" | "landing" | null {
  if (place.profile_button !== undefined) return place.profile_button ?? null;
  return place.has_website ? "landing" : null;
}

/**
 * The profile's lead button. "Official Website" leaves for the business's own domain (the referrer is kept, so the
 * owner sees our visitors in their own analytics; paid-plan links are marked sponsored). "Visit Website" opens the
 * landing page hosted here.
 */
export function ProfileButton({ place, t, tc }: { place: PlaceDetail; t: Translate; tc: (text: string) => string }) {
  const lead = leadButton(place);
  const buttonClass =
    "place-website-link inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-gula-900 px-5 py-2 font-bold text-coconut hover:bg-gula-800 dark:bg-coconut dark:text-gula-900 dark:hover:bg-santan-100";
  if (lead === "official" && place.official_website) {
    const href = webUrl(place.official_website);
    return (
      <ContactLink slug={place.slug} kind="website" href={href} target="_blank" rel={place.official_website_sponsored ? "noopener sponsored" : "noopener"} className={buttonClass}>
        <Globe className="size-4 shrink-0" aria-hidden />
        <span className="flex min-w-0 flex-col items-start leading-tight">
          <span>{tc(t("Official Website"))}</span>
          <span className="max-w-full truncate text-xs font-semibold opacity-80">{displayHost(href)}</span>
        </span>
        <ExternalLink className="size-4 shrink-0" aria-hidden />
      </ContactLink>
    );
  }
  if (lead === "landing") {
    return (
      <Link href={`/site/${place.slug}`} className={buttonClass}>
        <Globe className="size-4" aria-hidden />
        {tc(t("Visit website"))}
      </Link>
    );
  }
  return null;
}

export function displayHost(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function Contacts({ place, t, tc }: { place: PlaceDetail; t: Translate; tc: (text: string) => string }) {
  const c = place.contacts;
  const items: { key: string; href: string; label: string; icon: ReactNode; primary?: boolean }[] = [];
  if (c.whatsapp) items.push({ key: "whatsapp", href: whatsappUrl(c.whatsapp), label: "WhatsApp", icon: <MessageCircle className="size-4" aria-hidden />, primary: true });
  if (c.phone) items.push({ key: "phone", href: telUrl(c.phone), label: t("Call {phone}", { phone: c.phone }), icon: <Phone className="size-4" aria-hidden /> });
  // already the lead button above the contacts
  if (c.website && leadButton(place) !== "official") items.push({ key: "website", href: webUrl(c.website), label: t("Website"), icon: <Globe className="size-4" aria-hidden /> });
  if (c.email) items.push({ key: "email", href: `mailto:${c.email}`, label: c.email, icon: <AtSign className="size-4" aria-hidden /> });
  for (const social of ["facebook", "instagram", "tiktok"] as const) {
    const value = c[social];
    if (value) items.push({ key: social, href: webUrl(value.includes(".") ? value : `${social}.com/${value.replace(/^@/, "")}`), label: social[0].toUpperCase() + social.slice(1), icon: <Globe className="size-4" aria-hidden /> });
  }
  if (!items.length) return null;
  return (
    <section className="place-contacts flex flex-col gap-3 rounded-card border border-santan-200 p-4 dark:border-santan-800" aria-labelledby="contacts-title">
      <h2 id="contacts-title" className="font-display text-lg font-black">
        {tc(t("Get in touch"))}
      </h2>
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={item.key}>
            <ContactLink
              slug={place.slug}
              href={item.href}
              target={item.href.startsWith("http") ? "_blank" : undefined}
              rel={item.href.startsWith("http") ? "noreferrer" : undefined}
              className={[
                "place-contact inline-flex h-10 w-full items-center gap-2 rounded-full px-4 text-sm font-bold",
                item.primary ? "bg-[#1f9d55] text-white hover:bg-[#188046]" : "border border-santan-300 hover:bg-santan-100 dark:border-santan-700 dark:hover:bg-santan-800",
              ].join(" ")}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </ContactLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
