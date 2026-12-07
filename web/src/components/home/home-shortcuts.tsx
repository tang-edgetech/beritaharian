import { toneFor } from "@/components/news/category-tone";
import { NeedSearch } from "@/components/places/need-search";
import { PlaceCardItem, SectorIcon } from "@/components/places/place-bits";
import Link from "@/components/site/link";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import { getPlaces, getSectors } from "@/lib/places";
import type { Sector } from "@cendol/api-client";
import { ArrowRight, Map as MapIcon, Megaphone, Newspaper, Search, Siren, Store } from "lucide-react";

/** The things people come to do, one tap away: find a service, check alerts, report a problem. */
export async function QuickActions() {
  const t = await getServerT();
  const tc = await getServerTitleCase();
  const actions = [
    { href: "/business", label: tc(t("Find a service")), hint: t("Plumbers, food, shops"), icon: Store, tone: "bg-pandan-700 text-white hover:bg-pandan-800" },
    { href: "/alerts", label: tc(t("Alerts")), hint: t("Floods, roads, outages"), icon: Siren, tone: "bg-red-700 text-white hover:bg-red-800" },
    { href: "/report", label: tc(t("Report a problem")), hint: t("Potholes, rubbish, lights"), icon: Megaphone, tone: "bg-marigold-400 text-gula-900 hover:bg-marigold-300" },
    { href: "/map", label: tc(t("Map")), hint: t("Everything near you"), icon: MapIcon, tone: "bg-white text-gula-900 ring-1 ring-santan-200 hover:bg-santan-100 dark:bg-santan-900 dark:text-coconut dark:ring-santan-700 dark:hover:bg-santan-800" },
    { href: "/news", label: tc(t("Latest news")), hint: t("Checked before it's posted"), icon: Newspaper, tone: "bg-white text-gula-900 ring-1 ring-santan-200 hover:bg-santan-100 dark:bg-santan-900 dark:text-coconut dark:ring-santan-700 dark:hover:bg-santan-800" },
    { href: "/search", label: tc(t("Search")), hint: t("News, places, topics"), icon: Search, tone: "bg-white text-gula-900 ring-1 ring-santan-200 hover:bg-santan-100 dark:bg-santan-900 dark:text-coconut dark:ring-santan-700 dark:hover:bg-santan-800" },
  ];
  return (
    <nav className="quick-actions site-container" aria-label={t("Quick actions")}>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {actions.map(({ href, label, hint, icon: Icon, tone }) => (
          <li key={href}>
            <Link href={href} className={`quick-action flex h-full items-center gap-3 rounded-card px-3 py-3 transition-colors sm:flex-col sm:items-start sm:gap-2 sm:p-4 ${tone}`}>
              <Icon className="size-6 shrink-0" aria-hidden />
              <span className="flex min-w-0 flex-col">
                <span className="font-display leading-tight font-extrabold">{label}</span>
                <span className="hidden text-xs opacity-80 sm:block">{hint}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** The everyday needs people search for most, straight from the home page. Missing categories are skipped. */
const POPULAR = ["plumber", "electrician", "aircon-service", "hawker-food", "cafe", "car-workshop", "clinic", "pharmacy", "vehicle-accessories", "phones-electronics", "laundry", "hair-beauty"];

export async function DailyNeeds() {
  const [t, tc, sectors] = await Promise.all([getServerT(), getServerTitleCase(), getSectors()]);
  const bySlug = new Map(sectors.map((s) => [s.slug, s]));
  const popular = POPULAR.map((slug) => bySlug.get(slug)).filter((s): s is Sector => Boolean(s));

  return (
    <section className="daily-needs site-container" aria-labelledby="daily-needs-title">
      <div className="flex flex-col gap-5 rounded-3xl bg-pandan-900 p-5 text-white sm:p-8 dark:bg-pandan-950">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 id="daily-needs-title" className="font-display text-2xl font-black sm:text-3xl">
              {tc(t("What do you need today?"))}
            </h2>
            <p className="text-pandan-100">{t("Local shops and services with opening hours, directions and reviews from real customers.")}</p>
          </div>
          <Link href="/business" className="inline-flex items-center gap-1 text-sm font-bold text-marigold-300 hover:underline">
            {tc(t("All services"))}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <div className="text-gula-900">
          <NeedSearch />
        </div>
        {popular.length ? (
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {popular.map((sector) => (
              <li key={sector.slug}>
                <Link href={`/places/${sector.slug}`} className="need-chip flex h-full items-center gap-2 rounded-xl bg-white/10 p-2 ring-1 ring-white/15 hover:bg-white/20">
                  <span className={`inline-flex size-8 shrink-0 items-center justify-center rounded-lg ${toneFor(sector.color).chip}`}>
                    <SectorIcon icon={sector.icon} className="size-4" />
                  </span>
                  <span className="min-w-0 text-sm leading-tight font-semibold">{sector.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}

/** The best-reviewed places right now, so the home page always has something worth a visit. */
export async function TopPlaces() {
  const [t, tc, page] = await Promise.all([getServerT(), getServerTitleCase(), getPlaces({ sort: "rating" })]);
  const cards = (page?.data ?? []).filter((c) => c.rating_count > 0).slice(0, 4);
  if (!cards.length) return null;

  return (
    <section className="top-places site-container flex flex-col gap-5" aria-labelledby="top-places-title">
      <div className="topic-head flex items-end justify-between gap-4 border-b-2 border-gula-900 pb-2 dark:border-santan-200">
        <h2 id="top-places-title" className="font-display text-2xl font-black text-gula-900 dark:text-coconut">
          {tc(t("Top rated in Melaka"))}
        </h2>
        <Link href="/places?sort=rating" className="inline-flex items-center gap-1 text-sm font-bold text-pandan-700 hover:underline dark:text-pandan-300">
          {tc(t("More places"))}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <li key={card.id}>
            <PlaceCardItem card={card} />
          </li>
        ))}
      </ul>
    </section>
  );
}
