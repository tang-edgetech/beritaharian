import { LiveAlertsStrip } from "@/components/civic/live-alerts-strip";
import { FlashMessage } from "@/components/site/flash-message";
import { SponsoredSlotBlock } from "@/components/sponsored/sponsored-bits";
import { LeadStory, RankedList, StoryCard } from "@/components/news/article-cards";
import { toneFor } from "@/components/news/category-tone";
import { alternatesFor } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import { getAreas, getBanners, getHome } from "@/lib/news";
import { BannerSlider } from "@/components/home/banner-slider";
import { BasicBanners, StandardBanners } from "@/components/home/banner-tiers";
import { DailyNeeds, QuickActions, TopPlaces } from "@/components/home/home-shortcuts";
import type { Metadata } from "next";
import type { HomeSection } from "@cendol/api-client";
import { ArrowRight, Map as MapIcon, Store, Zap } from "lucide-react";
import Link from "@/components/site/link";
import { Suspense } from "react";
import { WhatsOnStrip } from "@/components/events/whats-on-strip";
import { articleHref, sectionHref } from "@/lib/news";

export async function generateMetadata(): Promise<Metadata> {
  return { alternates: alternatesFor(await getLang(), "/") };
}

/**
 * The home page, built for doing things, not only reading. Banners show by level (premium slider at the top,
 * standard cards under the top stories, basic "Promotions" tiles lower down), then urgent alerts, one-tap actions,
 * top stories, "what do you need today?", top-rated places, one row of the latest four per news section, and the area strip.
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
          <h1 className="page-heading">Apa cerita, Melaka?</h1>
          <p className="page-lead">{t("The first stories are being written and checked. Check back soon.")}</p>
        </div>
        <QuickActions />
        <StandardBanners banners={standard} />
        <DailyNeeds />
        <BasicBanners banners={basic} />
      </div>
    );
  }

  return (
    <div className="kopitiam-board flex flex-col gap-10 pt-6 sm:gap-12">
      <h1 className="sr-only">{t("Cendol Satay: today's news from Melaka")}</h1>
      {/* one-time notes carried here, e.g. after closing an account */}
      <div className="board-flash site-container empty:hidden">
        <FlashMessage />
      </div>

      <BannerSlider banners={premium} />
      {/* breaking news and live alerts sit together; the wrapper hides itself when both are empty */}
      <div className="board-urgent hidden flex-col gap-3 has-[section]:flex">
        {home.breaking.length ? (
          <section className="breaking-strip site-container" aria-label={t("Breaking news")}>
            <div className="flex flex-col gap-2 rounded-card bg-red-700 px-4 py-3 text-white sm:flex-row sm:items-center sm:gap-4">
              <span className="inline-flex items-center gap-1.5 text-xs font-black tracking-widest uppercase">
                <Zap className="size-4" aria-hidden />
                {tc(t("Breaking"))}
              </span>
              <ul className="flex min-w-0 flex-col gap-1 sm:flex-row sm:gap-6">
                {home.breaking.map((a) => (
                  <li key={a.slug} className="min-w-0">
                    <Link href={articleHref(a)} className="block truncate font-semibold hover:underline">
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

      <QuickActions />

      <section className="board-top site-container grid gap-8 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]" aria-label={t("Top stories")}>
        <LeadStory article={home.lead} />
        {home.today.length ? <RankedList articles={home.today} /> : null}
      </section>

      {/* paid spots, always labelled Sponsored, in their own row between the top stories and the sections; hidden when nothing is running */}
      <div className="board-sponsored site-container hidden flex-col gap-3 has-[section]:flex">
        <Suspense fallback={null}>
          <SponsoredSlotBlock slot="home_top" label={t("Sponsored place")} />
          <SponsoredSlotBlock slot="shoutout_strip" />
        </Suspense>
      </div>

      <StandardBanners banners={standard} />

      <DailyNeeds />

      <Suspense fallback={null}>
        <TopPlaces />
      </Suspense>

      <Suspense fallback={null}>
        <div className="site-container">
          <WhatsOnStrip />
        </div>
      </Suspense>

      <BasicBanners banners={basic} />

      {/* one row per news section: its latest four stories (two by two on phones) */}
      {home.sections.map((section) => (
        <section key={section.category.slug} className="topic-row site-container flex flex-col gap-5" aria-labelledby={`topic-${section.category.slug}`}>
          <SectionHead section={section} />
          <div className="topic-row-cards grid grid-cols-2 gap-x-4 gap-y-6 sm:gap-x-6 lg:grid-cols-4">
            {section.articles.slice(0, 4).map((article) => (
              <StoryCard key={article.slug} article={article} />
            ))}
          </div>
        </section>
      ))}

      {areas.length ? (
        <section className="area-strip site-container" aria-labelledby="area-strip-title">
          <div className="flex flex-col gap-4 rounded-card bg-pandan-700 px-5 py-6 text-coconut sm:px-8">
            <div className="flex flex-col gap-1">
              <h2 id="area-strip-title" className="font-display text-2xl font-black">{tc(t("Near you"))}</h2>
              <p className="text-sm text-pandan-100">{t("News by place, and the places themselves: stalls, stays and services on the map.")}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/places" className="inline-flex h-10 items-center gap-1.5 rounded-full bg-coconut px-4 text-sm font-extrabold text-gula-900 hover:bg-santan-100">
                <Store className="size-4" aria-hidden />
                {tc(t("Browse places"))}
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
    </div>
  );
}

async function SectionHead({ section }: { section: HomeSection }) {
  const tone = toneFor(section.category.color);
  const t = await getServerT();
  const tc = await getServerTitleCase();
  return (
    <div className="topic-head flex items-end justify-between gap-4 border-b-2 border-gula-900 pb-2 dark:border-santan-200">
      <h2 id={`topic-${section.category.slug}`} className="flex items-center gap-2.5 font-display text-2xl font-black text-gula-900 dark:text-coconut">
        <span className={`size-3 rounded-full ${tone.dot}`} aria-hidden />
        {tc(section.category.name)}
      </h2>
      <Link href={sectionHref(section.category.slug)} className={`inline-flex items-center gap-1 text-sm font-bold ${tone.text} hover:underline`}>
        {tc(t("More"))} <span className="sr-only">{section.category.name}</span>
        <ArrowRight className="size-4" aria-hidden />
      </Link>
    </div>
  );
}
