import { SiteView } from "@/components/business-site/site-view";
import { pageLabel, templateStyle } from "@/components/business-site/site-theme";
import { alternatesFor } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import { siteHref, getSite } from "@/lib/sites";
import type { PublicSite, PublicSitePage, SitePageKey } from "@cendol/api-client";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

/* A business website hosted on Cendol Satay: /site/{slug} is its home page, /site/{slug}/{menu|gallery|about|contact} the others. */

type Props = { params: Promise<{ slug: string; page?: string[] }> };

function pickPage(site: PublicSite, page: string[] | undefined): PublicSitePage | null {
  if (page && page.length > 1) return null;
  const key = (page?.[0] ?? "home") as SitePageKey;
  return site.pages.find((p) => p.key === key) ?? (key === "home" ? (site.pages[0] ?? null) : null);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, page } = await params;
  const [site, t, tc, lang] = await Promise.all([getSite(slug), getServerT(), getServerTitleCase(), getLang()]);
  if (!site || site === "not-found") return { title: tc(t("Website not found")) };
  const current = pickPage(site, page);
  if (!current) return { title: tc(t("Website not found")) };
  const place = site.place;
  const hero = site.pages.flatMap((p) => p.sections).find((s) => s.key === "hero");
  const tagline = hero && hero.key === "hero" ? hero.tagline : null;
  const description = (tagline ?? place.description ?? t("{name} in Melaka.", { name: place.name })).slice(0, 160);
  const image = (hero && hero.key === "hero" ? hero.image : null) ?? place.photos[0] ?? null;
  const name = current.key === "home" ? place.name : `${tc(t(pageLabel(current.key, templateStyle(site.template))))} · ${place.name}`;
  return {
    // the business's own name leads, not ours
    title: { absolute: name },
    description,
    alternates: alternatesFor(lang, siteHref(slug, current.key)),
    openGraph: { type: "website", title: name, description, siteName: place.name, images: image?.large ? [{ url: image.large, alt: image.alt }] : undefined },
  };
}

export default function BusinessSitePage({ params }: Props) {
  return (
    <Suspense fallback={<div className="site-container min-h-[60vh] py-16" aria-busy="true" />}>
      <SiteContent params={params} />
    </Suspense>
  );
}

async function SiteContent({ params }: Props) {
  const { slug, page } = await params;
  const [site, t, tc] = await Promise.all([getSite(slug), getServerT(), getServerTitleCase()]);
  if (site === "not-found") notFound();
  if (!site) {
    return (
      <div className="site-container py-16">
        <h1 className="page-heading">{tc(t("This website is taking a moment"))}</h1>
        <p className="page-lead mt-2">{t("We couldn't load it. Please refresh in a minute.")}</p>
      </div>
    );
  }
  const current = pickPage(site, page);
  if (!current) notFound();

  const place = site.place;
  const primary = place.locations.find((l) => l.is_primary) ?? place.locations[0];
  const structured = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: place.name,
    description: place.description ?? undefined,
    image: place.photos.map((p) => p.large).filter(Boolean),
    telephone: place.contacts.phone ?? primary?.phone ?? undefined,
    address: primary ? { "@type": "PostalAddress", streetAddress: primary.address, postalCode: primary.postcode ?? undefined, addressLocality: primary.area?.name, addressRegion: "Melaka", addressCountry: "MY" } : undefined,
    geo: primary ? { "@type": "GeoCoordinates", latitude: primary.latitude, longitude: primary.longitude } : undefined,
    aggregateRating: place.rating_count ? { "@type": "AggregateRating", ratingValue: place.rating_avg, reviewCount: place.rating_count, bestRating: 5, worstRating: 1 } : undefined,
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, "\u003c") }} />
      <SiteView site={site} page={current} t={t} tc={tc} />
    </>
  );
}
