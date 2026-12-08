import { MediaImage } from "@/components/news/media-image";
import { ArrowLeft } from "lucide-react";
import Link from "@/components/site/link";
import type { Translate } from "@/i18n/translate";
import { placeHref } from "@/lib/place-links";
import { siteHref } from "@/lib/site-links";
import type { PublicSite, PublicSitePage, SitePageKey } from "@cendol/api-client";
import { SiteSection } from "./site-sections";
import { pageLabel, SITE_THEMES, templateStyle } from "./site-theme";
import { SiteTracker } from "./site-tracker";

/** A business website: its own bar with the page links, the sections of one page, and a "Hosted on Cendol Satay" footer. */
export function SiteView({
  site,
  page,
  t,
  tc,
  pageHref,
  preview = false,
}: {
  site: PublicSite;
  page: PublicSitePage;
  t: Translate;
  tc: (text: string) => string;
  /** where the page links go; the owner's preview keeps them inside the preview */
  pageHref?: (page: SitePageKey) => string;
  /** the owner's preview: visits are not counted */
  preview?: boolean;
}) {
  const hrefFor = pageHref ?? ((key: SitePageKey) => siteHref(site.place.slug, key));
  const theme = SITE_THEMES[site.color] ?? SITE_THEMES.pandan;
  const style = templateStyle(site.template);
  const place = site.place;
  const heroFirst = page.sections[0]?.key === "hero";
  const title = page.key === "home" ? place.name : `${tc(t(pageLabel(page.key, style)))} · ${place.name}`;

  return (
    <div className={`business-site business-site-${site.template} flex flex-col`}>
      {preview ? null : <SiteTracker slug={place.slug} />}
      {/* the landing page is one view of the business's profile: a thin bar leads back to it (reviews, map, photos) */}
      <div className="site-profile-bar bg-gula-900 text-sm text-coconut dark:bg-santan-900">
        <div className="site-container flex items-center justify-between gap-3 py-1.5">
          {preview ? (
            <span className="inline-flex min-w-0 items-center gap-1 font-semibold">
              <ArrowLeft className="size-4 shrink-0" aria-hidden />
              <span className="truncate">{tc(t("Back to Profile"))}</span>
            </span>
          ) : (
            <Link href={placeHref(place.sector?.slug, place.slug)} className="inline-flex min-w-0 items-center gap-1 font-semibold hover:underline">
              <ArrowLeft className="size-4 shrink-0" aria-hidden />
              <span className="truncate">{tc(t("Back to Profile"))}</span>
            </Link>
          )}
          <span className="hidden shrink-0 text-xs opacity-80 sm:inline">{t("Reviews, map and photos on Cendol Satay")}</span>
        </div>
      </div>
      <nav aria-label={t("Website pages")} className={`site-nav border-b bg-white/95 backdrop-blur dark:bg-santan-950/95 ${theme.border}`}>
        <div className="site-container flex items-center gap-3 py-2">
          <Link href={hrefFor("home")} className="flex min-w-0 shrink-0 items-center gap-2 font-display font-black">
            {place.logo ? <MediaImage media={place.logo} sizes="32px" className="size-8 rounded-lg object-cover" /> : null}
            <span className="max-w-[40vw] truncate sm:max-w-none">{place.name}</span>
          </Link>
          {site.pages.length > 1 ? (
            <ul className="ml-auto flex min-w-0 gap-1 overflow-x-auto text-sm font-semibold">
              {site.pages.map((p) => (
                <li key={p.key} className="shrink-0">
                  <Link
                    href={hrefFor(p.key)}
                    aria-current={p.key === page.key ? "page" : undefined}
                    className={["inline-flex h-9 items-center rounded-full px-3", p.key === page.key ? theme.chip : "hover:bg-santan-100 dark:hover:bg-santan-800"].join(" ")}
                  >
                    {tc(t(pageLabel(p.key, style)))}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </nav>

      {heroFirst ? null : (
        <header className={`site-page-title ${theme.hero}`}>
          <div className="site-container py-8">
            <h1 className="font-display text-3xl font-black sm:text-4xl">{title}</h1>
          </div>
        </header>
      )}

      {page.sections.map((section, i) => (
        <SiteSection key={section.key} section={section} ctx={{ site, theme, style, t, tc, first: heroFirst && i === 0 }} />
      ))}

      <footer className="site-hosted border-t border-santan-200 py-6 text-sm text-santan-600 dark:border-santan-800 dark:text-santan-300">
        <div className="site-container flex flex-wrap items-center justify-between gap-3">
          <p>
            {t("Hosted on Cendol Satay.")}{" "}
            <Link href={placeHref(place.sector?.slug, place.slug)} className="font-semibold hover:underline">
              {t("See {name} on Cendol Satay", { name: place.name })}
            </Link>
          </p>
          <Link href="/business" className="font-semibold hover:underline">
            {t("Get a website like this for your business")} →
          </Link>
        </div>
      </footer>
    </div>
  );
}
