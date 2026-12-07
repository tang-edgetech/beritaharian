import { MediaImage } from "@/components/news/media-image";
import { OpenNowLine, Stars } from "@/components/places/place-bits";
import { ContactLink } from "@/components/places/place-tracker";
import { ReviewItem } from "@/components/places/review-item";
import Link from "@/components/site/link";
import { plural, type Translate } from "@/i18n/translate";
import { DAY_NAMES, directionsUrl, placeHref, ratingText, telUrl, webUrl, whatsappUrl } from "@/lib/place-links";
import type { MediaItem, PlaceDetail, PublicSite, PublicSiteSection, SiteButton } from "@cendol/api-client";
import { MapView } from "@cendol/map";
import { AtSign, Clock, Globe, MapPin, MessageCircle, Navigation, Phone } from "lucide-react";
import type { ReactNode } from "react";
import type { SiteTheme, TemplateStyle } from "./site-theme";

/* Each part of a business website, drawn from the published copy plus the live listing. */

export interface SectionContext {
  site: PublicSite;
  theme: SiteTheme;
  style: TemplateStyle;
  t: Translate;
  tc: (text: string) => string;
  /** the first section on the page gets the page's only h1 */
  first: boolean;
}

type Of<K extends PublicSiteSection["key"]> = Extract<PublicSiteSection, { key: K }>;

export function SiteSection({ section, ctx }: { section: PublicSiteSection; ctx: SectionContext }) {
  switch (section.key) {
    case "hero":
      return <Hero section={section} ctx={ctx} />;
    case "about":
      return <About section={section} ctx={ctx} />;
    case "offerings":
      return <Offerings section={section} ctx={ctx} />;
    case "gallery":
      return <Gallery section={section} ctx={ctx} />;
    case "faq":
      return <Faq section={section} ctx={ctx} />;
    case "contact":
      return <Contact section={section} ctx={ctx} />;
    case "promotions":
      return <Promotions heading={section.heading} ctx={ctx} />;
    case "hours":
      return <Hours heading={section.heading} ctx={ctx} />;
    case "reviews":
      return <Reviews heading={section.heading} ctx={ctx} />;
  }
}

/* ---- shared bits ---- */

function Block({ id, heading, fallback, ctx, soft, children }: { id: string; heading: string | null; fallback: string; ctx: SectionContext; soft?: boolean; children: ReactNode }) {
  const Title = ctx.first ? "h1" : "h2";
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={["site-block scroll-mt-28 py-10 sm:py-14", soft ? ctx.theme.soft : ""].join(" ")}>
      <div className="site-container flex flex-col gap-6">
        <Title id={`${id}-title`} className={`font-display text-2xl font-black sm:text-3xl ${ctx.theme.accent}`}>
          {heading ?? ctx.tc(ctx.t(fallback))}
        </Title>
        {children}
      </div>
    </section>
  );
}

const primaryLocation = (place: PlaceDetail) => place.locations.find((l) => l.is_primary) ?? place.locations[0];

/** Where a "main button" goes, or null when the listing has no such contact. */
function buttonTarget(button: SiteButton, place: PlaceDetail): { href: string; icon: ReactNode } | null {
  const c = place.contacts;
  const where = primaryLocation(place);
  const phone = c.phone ?? where?.phone;
  switch (button) {
    case "whatsapp":
      return c.whatsapp ? { href: whatsappUrl(c.whatsapp), icon: <MessageCircle className="size-5" aria-hidden /> } : null;
    case "call":
      return phone ? { href: telUrl(phone), icon: <Phone className="size-5" aria-hidden /> } : null;
    case "directions":
      return where ? { href: directionsUrl(where.latitude, where.longitude), icon: <Navigation className="size-5" aria-hidden /> } : null;
    case "email":
      return c.email ? { href: `mailto:${c.email}`, icon: <AtSign className="size-5" aria-hidden /> } : null;
    case "website":
      return c.website ? { href: webUrl(c.website), icon: <Globe className="size-5" aria-hidden /> } : null;
  }
}

export const BUTTON_TEXT: Record<SiteButton, string> = {
  whatsapp: "Chat on WhatsApp",
  call: "Call us",
  directions: "Get directions",
  email: "Email us",
  website: "Visit our website",
};

function external(href: string) {
  return href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {};
}

/* ---- sections ---- */

function Hero({ section, ctx }: { section: Of<"hero">; ctx: SectionContext }) {
  const { site, theme, style, t, tc } = ctx;
  const place = site.place;
  const button = section.button ? buttonTarget(section.button, place) : null;
  const where = primaryLocation(place);
  const Title = ctx.first ? "h1" : "h2";
  const words = (
    <div className="flex flex-col gap-4">
      {place.logo ? <MediaImage media={place.logo} sizes="72px" className="size-16 rounded-2xl border-2 border-white/70 object-cover shadow" /> : null}
      <Title className="font-display text-4xl leading-tight font-black text-balance sm:text-5xl">{place.name}</Title>
      {section.tagline ? <p className="max-w-xl text-lg opacity-90 sm:text-xl">{section.tagline}</p> : null}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm opacity-90">
        {place.rating_count ? (
          <span className="inline-flex items-center gap-2">
            <Stars value={place.rating_avg} size="sm" />
            {ratingText(t, place.rating_avg, place.rating_count)}
          </span>
        ) : null}
        {where?.area ? (
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-4" aria-hidden />
            {where.area.name}
          </span>
        ) : null}
      </div>
      {button && section.button ? (
        <ContactLink
          slug={place.slug}
          href={button.href}
          {...external(button.href)}
          className={`site-hero-button inline-flex h-12 items-center gap-2 self-start rounded-full px-6 font-bold shadow-sm ${theme.button}`}
        >
          {button.icon}
          {tc(t(BUTTON_TEXT[section.button]))}
        </ContactLink>
      ) : null}
    </div>
  );

  if (style.hero === "cover" && section.image) {
    return (
      <section className="site-hero relative isolate overflow-hidden">
        <MediaImage media={section.image} sizes="100vw" priority className="absolute inset-0 -z-10 size-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 via-black/40 to-black/10" aria-hidden />
        <div className="site-container flex min-h-[22rem] items-end py-12 text-white sm:min-h-[28rem]">{words}</div>
      </section>
    );
  }

  return (
    <section className={`site-hero ${theme.hero}`}>
      <div className={["site-container grid items-center gap-8 py-10 sm:py-14", section.image ? "md:grid-cols-2" : ""].join(" ")}>
        {words}
        {section.image ? <MediaImage media={section.image} sizes="(min-width: 768px) 50vw, 100vw" priority className="aspect-[4/3] w-full rounded-3xl object-cover shadow-lg" /> : null}
      </div>
    </section>
  );
}

function About({ section, ctx }: { section: Of<"about">; ctx: SectionContext }) {
  if (!section.body) return null;
  return (
    <Block id="about" heading={section.heading} fallback="About us" ctx={ctx}>
      <p className="max-w-3xl text-lg leading-relaxed whitespace-pre-line text-santan-800 dark:text-santan-100">{section.body}</p>
    </Block>
  );
}

function Offerings({ section, ctx }: { section: Of<"offerings">; ctx: SectionContext }) {
  const items = section.items.filter((i) => i.name);
  if (!items.length) return null;
  const { theme, style } = ctx;

  return (
    <Block id="offerings" heading={section.heading} fallback={style.offeringsLabel} ctx={ctx} soft>
      {style.offerings === "list" ? (
        <ul className="site-menu grid gap-x-10 gap-y-5 md:grid-cols-2">
          {items.map((item, i) => (
            <li key={i} className="flex gap-4">
              {item.image ? <MediaImage media={item.image} sizes="80px" className="size-20 shrink-0 rounded-xl object-cover" /> : null}
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-lg font-bold">{item.name}</span>
                  <span className={`min-w-4 flex-1 border-b-2 border-dotted ${theme.border}`} aria-hidden />
                  {item.price ? <span className={`shrink-0 font-bold tabular-nums ${theme.accent}`}>{item.price}</span> : null}
                </div>
                {item.description ? <p className="text-sm text-santan-700 dark:text-santan-300">{item.description}</p> : null}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="site-cards grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item, i) => (
            <li key={i} className={`flex flex-col overflow-hidden rounded-2xl border bg-white dark:bg-santan-950 ${theme.border}`}>
              {item.image ? <MediaImage media={item.image} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="aspect-[4/3] w-full object-cover" /> : null}
              <div className="flex flex-1 flex-col gap-2 p-4">
                <span className="font-display text-lg font-bold">{item.name}</span>
                {item.description ? <p className="text-sm text-santan-700 dark:text-santan-300">{item.description}</p> : null}
                {item.price ? <span className={`mt-auto self-start rounded-full px-3 py-1 text-sm font-bold tabular-nums ${theme.chip}`}>{item.price}</span> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Block>
  );
}

function Gallery({ section, ctx }: { section: Of<"gallery">; ctx: SectionContext }) {
  if (!section.images.length) return null;
  return (
    <Block id="gallery" heading={section.heading} fallback="Gallery" ctx={ctx}>
      <ul className="site-gallery grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
        {section.images.map((photo: MediaItem, i) => (
          <li key={photo.id} className={i === 0 ? "col-span-2 row-span-2" : ""}>
            <MediaImage media={photo} sizes={i === 0 ? "(min-width: 1024px) 50vw, 100vw" : "(min-width: 1024px) 25vw, 50vw"} className="aspect-square size-full rounded-xl object-cover" />
          </li>
        ))}
      </ul>
    </Block>
  );
}

function Faq({ section, ctx }: { section: Of<"faq">; ctx: SectionContext }) {
  const items = section.items.filter((i) => i.question && i.answer);
  if (!items.length) return null;
  return (
    <Block id="faq" heading={section.heading} fallback="Questions and answers" ctx={ctx} soft>
      <div className="site-faq flex max-w-3xl flex-col gap-2">
        {items.map((item, i) => (
          <details key={i} className={`group rounded-xl border bg-white px-4 py-3 dark:bg-santan-950 ${ctx.theme.border}`}>
            <summary className="cursor-pointer font-bold marker:content-none">{item.question}</summary>
            <p className="mt-2 whitespace-pre-line text-santan-700 dark:text-santan-300">{item.answer}</p>
          </details>
        ))}
      </div>
    </Block>
  );
}

function Contact({ section, ctx }: { section: Of<"contact">; ctx: SectionContext }) {
  const { site, theme, t } = ctx;
  const c = site.place.contacts;
  const where = primaryLocation(site.place);
  const items: { key: string; href: string; label: string; icon: ReactNode }[] = [];
  const show = (key: string) => section.show.length === 0 || section.show.includes(key);
  if (c.whatsapp && show("whatsapp")) items.push({ key: "whatsapp", href: whatsappUrl(c.whatsapp), label: "WhatsApp", icon: <MessageCircle className="size-5" aria-hidden /> });
  const phone = c.phone ?? where?.phone;
  if (phone && show("phone")) items.push({ key: "phone", href: telUrl(phone), label: phone, icon: <Phone className="size-5" aria-hidden /> });
  if (c.email && show("email")) items.push({ key: "email", href: `mailto:${c.email}`, label: c.email, icon: <AtSign className="size-5" aria-hidden /> });
  if (c.website && show("website")) items.push({ key: "website", href: webUrl(c.website), label: t("Website"), icon: <Globe className="size-5" aria-hidden /> });
  for (const social of ["facebook", "instagram", "tiktok"] as const) {
    const value = c[social];
    if (value && show(social)) {
      items.push({ key: social, href: webUrl(value.includes(".") ? value : `${social}.com/${value.replace(/^@/, "")}`), label: social[0].toUpperCase() + social.slice(1), icon: <Globe className="size-5" aria-hidden /> });
    }
  }
  if (where && show("directions")) items.push({ key: "directions", href: directionsUrl(where.latitude, where.longitude), label: ctx.tc(t("Get directions")), icon: <Navigation className="size-5" aria-hidden /> });
  if (!items.length && !section.note) return null;

  return (
    <Block id="contact" heading={section.heading} fallback="Contact us" ctx={ctx}>
      {section.note ? <p className="max-w-2xl text-lg whitespace-pre-line">{section.note}</p> : null}
      <ul className="site-contact grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item, i) => (
          <li key={item.key}>
            <ContactLink
              slug={site.place.slug}
              href={item.href}
              {...external(item.href)}
              className={[
                "flex h-14 items-center gap-3 rounded-2xl px-5 font-bold break-all",
                i === 0 ? theme.button : `border bg-white hover:bg-santan-50 dark:bg-santan-950 dark:hover:bg-santan-900 ${theme.border}`,
              ].join(" ")}
            >
              {item.icon}
              {item.label}
            </ContactLink>
          </li>
        ))}
      </ul>
    </Block>
  );
}

function Promotions({ heading, ctx }: { heading: string | null; ctx: SectionContext }) {
  const promotions = ctx.site.promotions;
  if (!promotions.length) return null;
  return (
    <Block id="promotions" heading={heading} fallback="Promotions" ctx={ctx}>
      <ul className="site-promotions grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {promotions.map((p) => {
          const body = (
            <>
              {p.image ? <MediaImage media={p.image} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="aspect-[16/9] w-full object-cover" /> : null}
              <div className="flex flex-col gap-1 p-4">
                <span className="font-display text-lg font-bold">{p.title}</span>
                {p.subtitle ? <span className="text-sm text-santan-700 dark:text-santan-300">{p.subtitle}</span> : null}
                {p.button_label && p.href ? <span className={`mt-2 text-sm font-bold ${ctx.theme.accent}`}>{p.button_label} →</span> : null}
              </div>
            </>
          );
          const card = `flex h-full flex-col overflow-hidden rounded-2xl border bg-white dark:bg-santan-950 ${ctx.theme.border}`;
          return (
            <li key={p.id}>
              {p.href ? (
                <a href={p.href} {...external(p.href)} className={`${card} hover:shadow-md`}>
                  {body}
                </a>
              ) : (
                <div className={card}>{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </Block>
  );
}

function Hours({ heading, ctx }: { heading: string | null; ctx: SectionContext }) {
  const { site, t, tc, theme } = ctx;
  const locations = site.place.locations;
  if (!locations.length) return null;
  return (
    <Block id="hours" heading={heading} fallback="Opening hours and map" ctx={ctx} soft>
      <div className="flex flex-col gap-8">
        {locations.map((location) => (
          <div key={location.id} className="site-branch grid gap-6 md:grid-cols-2">
            <div className="flex flex-col gap-3">
              {locations.length > 1 && location.label ? <h3 className="font-display text-lg font-bold">{location.label}</h3> : null}
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  {location.address}
                  {location.postcode ? `, ${location.postcode}` : ""}
                </span>
              </p>
              <p className="flex items-center gap-2">
                <Clock className="size-4" aria-hidden />
                <OpenNowLine open={location.open_now} label={location.hours_today} />
              </p>
              {location.week.some((d) => d.periods.length) ? (
                <table className="w-full max-w-sm text-sm">
                  <caption className="sr-only">{t("Opening hours")}</caption>
                  <tbody>
                    {location.week.map((day) => (
                      <tr key={day.day} className={`border-b border-dotted last:border-b-0 ${theme.border}`}>
                        <th scope="row" className="py-1.5 pr-4 text-left font-semibold">
                          {DAY_NAMES[day.day] ? t(DAY_NAMES[day.day]) : day.name}
                        </th>
                        <td className="py-1.5 text-right tabular-nums">{day.periods.length ? day.periods.map((p) => p.label).join(", ") : t("Closed")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : null}
              {location.hours_note ? <p className="text-sm text-santan-600 dark:text-santan-300">{location.hours_note}</p> : null}
              <ContactLink
                slug={site.place.slug}
                href={directionsUrl(location.latitude, location.longitude)}
                target="_blank"
                rel="noreferrer"
                className={`inline-flex h-11 items-center gap-2 self-start rounded-full px-5 font-bold ${theme.button}`}
              >
                <Navigation className="size-4" aria-hidden />
                {tc(t("Get directions"))}
              </ContactLink>
            </div>
            <MapView
              loadingLabel={t("Loading map…")}
              label={t("Map showing {name}", { name: site.place.name })}
              pins={[{ id: location.id, latitude: location.latitude, longitude: location.longitude, label: site.place.name, tone: site.place.sector?.color ?? "marigold" }]}
              center={{ latitude: location.latitude, longitude: location.longitude }}
              zoom={16}
              selectedId={location.id}
              className="site-map h-64 rounded-2xl md:h-full md:min-h-64"
            />
          </div>
        ))}
      </div>
    </Block>
  );
}

function Reviews({ heading, ctx }: { heading: string | null; ctx: SectionContext }) {
  const { site, t, tc } = ctx;
  const place = site.place;
  if (!place.reviews.length) return null;
  return (
    <Block id="reviews" heading={heading} fallback="Reviews" ctx={ctx}>
      <p className="flex flex-wrap items-center gap-3">
        <span className="font-display text-4xl font-black tabular-nums">{place.rating_avg.toFixed(1)}</span>
        <Stars value={place.rating_avg} size="md" />
        <span className="text-santan-600 dark:text-santan-300">{plural(t, place.rating_count, "{count} review", "{count} reviews")}</span>
      </p>
      <div className="flex max-w-3xl flex-col divide-y divide-santan-200 dark:divide-santan-800">
        {place.reviews.map((review) => (
          <ReviewItem key={review.id} review={review} slug={place.slug} />
        ))}
      </div>
      <Link href={`${placeHref(place.sector?.slug, place.slug)}/reviews`} className={`self-start font-bold hover:underline ${ctx.theme.accent}`}>
        {tc(t("All reviews on Cendol Satay"))} →
      </Link>
    </Block>
  );
}
