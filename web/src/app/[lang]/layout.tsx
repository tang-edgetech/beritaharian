import { AlertCheckIn } from "@/components/civic/alert-check-in";
import { ChineseHeadlineFont } from "@/components/design/chinese-headline-font";
import { BottomTabBar } from "@/components/site/site-client";
import { SiteFooter, SiteHeader, SiteMarquee, SitePopup } from "@/components/site/site-chrome";
import { TrackingScripts } from "@/components/site/tracking-scripts";
import { ALLOW_INDEXING, getEnabledLanguages, getSiteInfo, jsonLd, SITE_URL } from "@/lib/site-info";
import { HTML_LANG, LOCALES, type Lang } from "@/i18n/config";
import { LangProvider } from "@/i18n/client";
import { getLang, getServerT } from "@/i18n/server";
import type { Metadata, Viewport } from "next";
import { Suspense, ViewTransition } from "react";
import "../globals.css";

/** Both languages are built ahead of time; /ms/... is Bahasa Melayu, the plain address is English (src/proxy.ts). */
export function generateStaticParams(): { lang: Lang }[] {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const t = await getServerT();
  const { tracking } = await getSiteInfo();
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
    title: {
      default: t("Cendol Satay · Melaka news & places"),
      template: "%s · Cendol Satay",
    },
    description: t("Checked news, places to go and community reports for Melaka."),
    icons: {
      icon: "/brand/cendol-satay-pin-icon.png",
      apple: "/brand/cendol-satay-pin-icon.png",
    },
    openGraph: {
      siteName: "Cendol Satay",
      locale: { en: "en_MY", ms: "ms_MY", zh: "zh_MY" }[lang],
      type: "website",
      images: [{ url: "/brand/cendol-satay-pin.png", alt: "Cendol Satay" }],
    },
    twitter: { card: "summary_large_image" },
    // Staging and local copies stay out of search engines; see robots.ts.
    robots: ALLOW_INDEXING ? undefined : { index: false, follow: false },
    // Search Console / Bing Webmaster ownership codes from Admin › Settings › Extra
    verification: {
      google: tracking.googleVerification ?? undefined,
      other: tracking.bingVerification ? { "msvalidate.01": tracking.bingVerification } : undefined,
    },
  };
}

/** Tells search engines who publishes the site and how to search it. */
const organization = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "NewsMediaOrganization",
      "@id": `${SITE_URL}/#organization`,
      name: "Cendol Satay",
      url: SITE_URL,
      logo: `${SITE_URL}/brand/cendol-satay-pin-icon.png`,
      areaServed: "Melaka, Malaysia",
      publishingPrinciples: `${SITE_URL}/standards`,
      correctionsPolicy: `${SITE_URL}/standards#corrections`,
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: "Cendol Satay",
      publisher: { "@id": `${SITE_URL}/#organization` },
      potentialAction: {
        "@type": "SearchAction",
        target: `${SITE_URL}/search?q={query}`,
        "query-input": "required name=query",
      },
    },
  ],
};

export const viewport: Viewport = {
  themeColor: "#171411",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  const t = await getServerT();
  const enabled = await getEnabledLanguages();
  return (
    <html lang={HTML_LANG[lang]} className="dark">
      <body className="site-body flex min-h-dvh flex-col">
        <LangProvider lang={lang} enabled={enabled}>
          {lang === "zh" ? <ChineseHeadlineFont /> : null}
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(organization) }} />
          <a
            href="#main"
            className="skip-link sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-gula-900 focus:px-4 focus:py-2 focus:text-coconut"
          >
            {t("Skip to the news")}
          </a>
          <SiteHeader />
          <Suspense fallback={null}>
            <SiteMarquee />
          </Suspense>
          <ViewTransition default={{ page: "page-arrives", default: "none" }}>
            <main id="main" className="site-main flex flex-1 flex-col">
              {children}
            </main>
          </ViewTransition>
          <SiteFooter />
          <Suspense fallback={null}>
            <BottomTabBar />
          </Suspense>
          <Suspense fallback={null}>
            <TrackingScripts />
          </Suspense>
          <Suspense fallback={null}>
            <SitePopup />
          </Suspense>
          <Suspense fallback={null}>
            <AlertCheckIn />
          </Suspense>
        </LangProvider>
      </body>
    </html>
  );
}
