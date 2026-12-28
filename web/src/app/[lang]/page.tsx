import { LiveAlertsStrip } from "@/components/civic/live-alerts-strip";
import { FlashMessage } from "@/components/site/flash-message";
import { SponsoredSlotBlock } from "@/components/sponsored/sponsored-bits";
import { Ribbon } from "@/components/design/ribbon";
import { alternatesFor } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import { getAreas, getBanners, getHome } from "@/lib/news";
import { BannerSlider } from "@/components/home/banner-slider";
import { BasicBanners, StandardBanners } from "@/components/home/banner-tiers";
import { HomeHero } from "@/components/home/home-hero";
import { HomeClosing, HomePromise } from "@/components/home/home-moments";
import { HomeOpening, TOP_STORY_ID } from "@/components/home/opening/home-opening";
import { HomeBusinesses, MoreStories, TodayStories } from "@/components/home/home-rows";
import type { Metadata } from "next";
import { Map as MapIcon, Store, Zap } from "lucide-react";
import Link from "@/components/site/link";
import { Suspense } from "react";
import { WhatsOnStrip } from "@/components/events/whats-on-strip";
import { articleHref } from "@/lib/news";

export async function generateMetadata(): Promise<Metadata> {
  return { alternates: alternatesFor(await getLang(), "/") };
}

/**
 * The home page: the top story across the screen, then one clear row each for alerts, the stories people read today,
 * businesses, events and the rest of the news. Banners keep their sold places: premium at the very top, standard
 * under the top stories, basic lower down. A visit starts with the opening scene.
 */
export default async function HomePage() {
  const [home, areas, banners] = await Promise.all([getHome(), getAreas(), getBanners()]);
  const t = await getServerT();
  const tc = await getServerTitleCase();
  const premium = banners.filter((b) => b.level === "premium");
  const standard = banners.filter((b) => b.level === "standard");
  const basic = banners.filter((b) => b.level === "basic");

  if (!home) {
    return (
      <div className="site-container flex flex-col items-start gap-3 py-16">
        <FlashMessage className="self-stretch" />
        <h1 className="page-heading">{tc(t("The news is taking a moment"))}</h1>
        <p className="page-lead">{t("We couldn't load today's stories. Please refresh in a minute.")}</p>
      </div>
    );
  }

  if (!home.lead) {
    return (
      <div className="kopitiam-board flex flex-col gap-10 pt-6 pb-4">
        <BannerSlider banners={premium} />
        <div className="site-container flex flex-col items-start gap-3">
          <FlashMessage className="self-stretch" />
          <h1 className="headline text-4xl text-gula-900 sm:text-5xl dark:text-coconut">Apa cerita, Melaka?</h1>
          <p className="page-lead">{t("The first stories are being written and checked. Check back soon.")}</p>
        </div>
        <Suspense fallback={null}>
          <LiveAlertsStrip />
        </Suspense>
        <StandardBanners banners={standard} />
        <Suspense fallback={null}>
          <HomeBusinesses />
        </Suspense>
        <BasicBanners banners={basic} />
      </div>
    );
  }

  return (
    <div className={`kopitiam-board flex flex-col gap-10 sm:gap-12 ${premium.length ? "pt-6" : ""}`}>
      <h1 className="sr-only">{t("Cendol Satay: today's news from Melaka")}</h1>
      {/* one-time notes carried here, e.g. after closing an account */}
      <div className="board-flash site-container empty:hidden">
        <FlashMessage />
      </div>

      {/* premium banners are sold as the very top of the page, so the top story follows them */}
      <BannerSlider banners={premium} />

      {/* breaking news is never kept waiting */}
      {home.breaking.length ? null : <HomeOpening story={home.today[0] ?? home.lead} />}

      <div id={TOP_STORY_ID} tabIndex={-1} className="home-top outline-none flex scroll-mt-16 flex-col md:scroll-mt-27">
        <Suspense fallback={null}>
          <HomeHero article={home.lead} />
        </Suspense>
        <Ribbon
          tapes={[
            { tone: "marigold", words: [tc(t("Checked before posting")), tc(t("Floods")), tc(t("Road closures")), tc(t("Food")), tc(t("Community"))] },
            { tone: "pandan", words: [tc(t("What's on in Melaka")), tc(t("This week")), tc(t("Near you")), tc(t("Local businesses"))] },
          ]}
        />
      </div>

      <div className="home-urgent flex flex-col gap-3">
        {home.breaking.length ? (
          <section className="breaking-strip site-container" aria-label={t("Breaking news")}>
            <div className="flex flex-col gap-2 rounded-card bg-alert-600 px-4 py-3 text-white sm:flex-row sm:items-center sm:gap-4">
              <span className="headline inline-flex shrink-0 items-center gap-1.5 text-lg">
                <Zap className="size-5" aria-hidden />
                {tc(t("Breaking"))}
              </span>
              <ul className="flex min-w-0 flex-col gap-x-6 gap-y-1 sm:flex-row sm:flex-wrap">
                {home.breaking.map((a) => (
                  <li key={a.slug} className="min-w-0">
                    <Link href={articleHref(a)} lang={a.lang} className="block font-semibold break-words hover:underline">
                      {a.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : null}
        <Suspense fallback={null}>
          <LiveAlertsStrip />
        </Suspense>
      </div>

      <TodayStories articles={home.today} />

      {/* paid spots, always labelled Sponsored, in their own row under the top stories; hidden when nothing is running */}
      <div className="board-sponsored site-container hidden flex-col gap-3 has-[section]:flex">
        <Suspense fallback={null}>
          <SponsoredSlotBlock slot="home_top" label={t("Sponsored place")} />
          <SponsoredSlotBlock slot="shoutout_strip" />
        </Suspense>
      </div>
      <StandardBanners banners={standard} />

      <HomePromise />

      <Suspense fallback={null}>
        <HomeBusinesses />
      </Suspense>

      <Suspense fallback={null}>
        <div className="site-container empty:hidden">
          <WhatsOnStrip big />
        </div>
      </Suspense>

      <MoreStories sections={home.sections} shown={[home.lead, ...home.today]} />

      <BasicBanners banners={basic} />

      {areas.length ? (
        <section className="area-strip site-container" aria-labelledby="area-strip-title">
          <div className="flex flex-col gap-4 rounded-3xl bg-pandan-700 px-5 py-6 text-coconut sm:px-8">
            <div className="flex flex-col gap-1">
              <h2 id="area-strip-title" className="headline text-3xl sm:text-4xl">{tc(t("Near you"))}</h2>
              <p className="text-sm text-pandan-100">{t("News by area, and the businesses around you: stalls, stays and services.")}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/business" className="inline-flex h-10 items-center gap-1.5 rounded-full bg-coconut px-4 text-sm font-extrabold text-gula-900 hover:bg-santan-100">
                <Store className="size-4" aria-hidden />
                {tc(t("Browse businesses"))}
              </Link>
              <Link href="/map" className="inline-flex h-10 items-center gap-1.5 rounded-full border border-pandan-300 px-4 text-sm font-bold hover:bg-pandan-600">
                <MapIcon className="size-4" aria-hidden />
                {tc(t("Open the map"))}
              </Link>
            </div>
            <ul className="flex flex-wrap gap-2">
              {areas.flatMap((district) => [
                <li key={district.slug}>
                  <Link href={`/areas/${district.slug}`} className="inline-flex h-9 items-center rounded-full bg-marigold-400 px-4 text-sm font-extrabold text-gula-900 hover:bg-marigold-300">
                    {district.name}
                  </Link>
                </li>,
                ...district.children.slice(0, 4).map((place) => (
                  <li key={place.slug}>
                    <Link href={`/areas/${place.slug}`} className="inline-flex h-9 items-center rounded-full border border-pandan-400 px-4 text-sm font-semibold hover:bg-pandan-600">
                      {place.name}
                    </Link>
                  </li>
                )),
              ])}
            </ul>
          </div>
        </section>
      ) : null}

      <HomeClosing />
    </div>
  );
}
