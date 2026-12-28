import type { Sector } from "@cendol/api-client";
import {
  ArrowRight,
  ChevronRight,
  Clock,
  MapPinned,
  Plus,
  Sparkles,
  Star,
} from "lucide-react";
import { Suspense, type ReactNode } from "react";
import Link from "@/components/site/link";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import { plural, type Translate } from "@/i18n/translate";
import { getBusinesses, getSectors } from "@/lib/places";
import { BusinessCardItem } from "./business-card";
import { toneFor } from "../news/category-tone";
import { SectionPlaces } from "../news/section-places";
import { SectorIcon } from "./place-bits";
import { NeedSearch } from "./need-search";
import { FeaturedStrip } from "./featured-strip";

/*
  The Business section is a finder first: readers start from what they need today (a plumber, a car
  accessories shop, somewhere to eat) and land on the right list of places. Business news sits below.
  Each group lists sub-categories by web address; ones that don't exist (or were renamed) are skipped.
*/
const NEEDS: {
  key: string;
  title: (t: Translate) => string;
  hint: (t: Translate) => string;
  main: string;
  slugs: string[];
}[] = [
  {
    key: "home",
    title: (t) => t("Fix & improve my home"),
    hint: (t) => t("Leaks, wiring, gates, CCTV and more"),
    main: "services",
    slugs: [
      "plumber",
      "electrician",
      "aircon-service",
      "gates-windows",
      "home-security",
      "locksmith",
      "pest-control",
      "renovation",
      "cleaning",
      "hardware",
    ],
  },
  {
    key: "food",
    title: (t) => t("Eat & drink"),
    hint: (t) => t("From hawker stalls to cafes"),
    main: "food-drink",
    slugs: [
      "restaurant",
      "hawker-food",
      "cafe",
      "bakery",
      "desserts-drinks",
      "buffet-catering",
    ],
  },
  {
    key: "shops",
    title: (t) => t("Accessories & shopping"),
    hint: (t) => t("Vehicle, home, hobby, tech and fashion"),
    main: "shops",
    slugs: [
      "vehicle-accessories",
      "home-living",
      "outdoor-hobby",
      "phones-electronics",
      "clothing",
      "fashion-accessories",
      "lifestyle-gifts",
      "grocery",
      "bookstore",
    ],
  },
  {
    key: "errands",
    title: (t) => t("Everyday errands"),
    hint: (t) => t("Car, laundry, hair, printing, tuition"),
    main: "services",
    slugs: ["car-workshop", "laundry", "hair-beauty", "printing", "tuition"],
  },
  {
    key: "health",
    title: (t) => t("Health & care"),
    hint: (t) => t("Clinics, pharmacies, dentists and vets"),
    main: "health",
    slugs: ["clinic", "pharmacy", "dentist", "vet"],
  },
  {
    key: "stay",
    title: (t) => t("Stay & things to do"),
    hint: (t) => t("Hotels, homestays, parks and museums"),
    main: "stays",
    slugs: ["hotel", "homestay", "museum", "park", "gym-sports"],
  },
];

export async function BusinessHub({ stories }: { stories: ReactNode }) {
  const [t, tc, sectors] = await Promise.all([getServerT(), getServerTitleCase(), getSectors()]);
  const bySlug = new Map(sectors.map((s) => [s.slug, s]));
  const groups = NEEDS.map((need) => ({
    ...need,
    items: need.slugs
      .map((slug) => bySlug.get(slug))
      .filter((s): s is Sector => Boolean(s)),
  })).filter((g) => g.items.length);

  return (
    <div className="business-hub flex flex-col gap-12">
      <section
        className="business-finder flex flex-col gap-5 rounded-3xl bg-pandan-900 p-5 text-white sm:p-8 dark:bg-pandan-950"
        aria-labelledby="business-finder-title"
      >
        <div className="flex flex-col gap-2">
          <h2
            id="business-finder-title"
            className="font-display text-3xl font-black text-white sm:text-4xl"
          >
            {tc(t("What do you need today?"))}
          </h2>
          <p className="text-pandan-100">
            {t(
              "Shops and services around Melaka with opening hours, reviews from real customers and directions. Type what you need, or pick below.",
            )}
          </p>
        </div>
        <div className="business-finder-search text-gula-900">
          <NeedSearch />
        </div>
        <nav
          className="business-shortcuts flex flex-wrap gap-2"
          aria-label={t("Shortcuts")}
        >
          <Shortcut
            href="/places?open=1"
            icon={<Clock className="size-4" aria-hidden />}
            label={tc(t("Open now"))}
          />
          <Shortcut
            href="/places?sort=rating"
            icon={<Star className="size-4" aria-hidden />}
            label={tc(t("Top rated"))}
          />
          <Shortcut
            href="/map"
            icon={<MapPinned className="size-4" aria-hidden />}
            label={tc(t("On the map"))}
          />
          <Shortcut
            href="/places?sort=newest"
            icon={<Sparkles className="size-4" aria-hidden />}
            label={tc(t("Newly added"))}
          />
        </nav>
      </section>

      <FeaturedStrip />

      <section
        className="business-needs flex flex-col gap-5"
        aria-labelledby="business-needs-title"
      >
        <h2 id="business-needs-title" className="text-2xl font-black">
          {tc(t("Browse by what you need"))}
        </h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {groups.map((group) => (
            <article
              key={group.key}
              className={`need-group need-group-${group.key} flex flex-col gap-4 rounded-card border border-santan-200 bg-white p-5 dark:border-santan-800 dark:bg-santan-900`}
            >
              <header className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-0.5">
                  <h3 className="font-display text-lg font-extrabold text-gula-900 dark:text-coconut">
                    {tc(group.title(t))}
                  </h3>
                  <p className="text-sm text-santan-600 dark:text-santan-300">
                    {group.hint(t)}
                  </p>
                </div>
                {bySlug.has(group.main) ? (
                  <Link
                    href={`/places/${group.main}`}
                    className="need-group-all inline-flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-santan-100 dark:hover:bg-santan-800"
                    aria-label={t("See all in {group}", {
                      group: group.title(t),
                    })}
                    title={t("See all")}
                  >
                    <ArrowRight className="size-4" aria-hidden />
                  </Link>
                ) : null}
              </header>
              <ul className="grid grid-cols-2 gap-2">
                {group.items.map((sector) => (
                  <li key={sector.slug}>
                    <NeedTile sector={sector} t={t} />
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <SectionPlaces category="business" />

      <Suspense fallback={null}>
        <LocalBusinesses />
      </Suspense>

      <section className="business-owner-cta flex flex-col items-start gap-3 rounded-3xl bg-marigold-100 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6 dark:bg-gula-900">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-xl font-black text-gula-900 dark:text-coconut">
            {tc(t("Run a business in Melaka?"))}
          </h2>
          <p className="text-sm text-gula-800 dark:text-santan-200">
            {t(
              "Add it for free so neighbours can find you. Our team checks every listing before it goes up.",
            )}
          </p>
        </div>
        <Link
          href="/places/add"
          className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-gula-900 px-5 font-bold text-coconut hover:bg-gula-800 dark:bg-marigold-400 dark:text-gula-900"
        >
          <Plus className="size-4" aria-hidden />
          {tc(t("Add a business"))}
        </Link>
      </section>

      <section
        className="business-news flex flex-col gap-4"
        aria-labelledby="business-news-title"
      >
        <h2 id="business-news-title" className="text-2xl font-black">
          {tc(t("Business news"))}
        </h2>
        {stories}
      </section>
    </div>
  );
}

function Shortcut({
  href,
  icon,
  label,
}: {
  href: string;
  icon: ReactNode;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="business-shortcut inline-flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-3 text-sm font-bold text-white ring-1 ring-white/25 hover:bg-white/20"
    >
      {icon}
      {label}
    </Link>
  );
}

function NeedTile({ sector, t }: { sector: Sector; t: Translate }) {
  const count = sector.places_count ?? 0;
  return (
    <Link
      href={`/places/${sector.slug}`}
      className={`need-tile group flex h-full items-center gap-2.5 rounded-xl p-2 hover:bg-santan-100 dark:hover:bg-santan-800 ${count ? "" : "is-empty"}`}
    >
      <span
        className={`inline-flex size-9 shrink-0 items-center justify-center rounded-lg ${toneFor(sector.color).chip}`}
      >
        <SectorIcon icon={sector.icon} className="size-4" />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-sm leading-tight font-semibold text-gula-900 group-hover:underline dark:text-coconut">
          {sector.name}
        </span>
        <span className="text-xs text-santan-500">
          {count
            ? plural(t, count, "{count} place", "{count} places")
            : t("Be the first")}
        </span>
      </span>
      <ChevronRight
        className="ml-auto size-4 shrink-0 text-santan-400"
        aria-hidden
      />
    </Link>
  );
}

/** Businesses as businesses: a few to know, each opening its own page, then the whole directory. */
async function LocalBusinesses() {
  const [result, t, tc] = await Promise.all([getBusinesses({ sort: "recommended", perPage: 8 }), getServerT(), getServerTitleCase()]);
  if (!result?.data.length) return null;
  return (
    <section className="business-local flex flex-col gap-4" aria-labelledby="business-local-title">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-gula-900 pb-1 dark:border-santan-200">
        <div>
          <h2 id="business-local-title" className="text-2xl font-black">
            {tc(t("Local businesses"))}
          </h2>
          <p className="text-sm text-santan-600 dark:text-santan-300">{t("Their story, every branch, reviews and news on one page.")}</p>
        </div>
        <Link href="/business/directory" className="inline-flex items-center gap-1 text-sm font-bold text-pandan-700 hover:underline dark:text-pandan-300">
          {tc(t("Business directory"))}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {result.data.map((card) => (
          <li key={card.id}>
            <BusinessCardItem card={card} />
          </li>
        ))}
      </ul>
    </section>
  );
}
