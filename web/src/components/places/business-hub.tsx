import type { Sector } from "@cendol/api-client";
import {
  ArrowRight,
  Clock,
  MapPinned,
  Plus,
  Sparkles,
  Star,
} from "lucide-react";
import { Suspense, type ReactNode } from "react";
import { FOLDER_SHAPE } from "@/components/design/folder-card";
import { ScrollEffect } from "@/components/motion/scroll-effect";
import { SectionTitle } from "@/components/design/section-title";
import { BOLD_TONE, type BoldTone } from "@/components/design/tones";
import { PillLink } from "@/components/design/buttons";
import Link from "@/components/site/link";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import { plural, type Translate } from "@/i18n/translate";
import { categoryHref } from "@/lib/place-links";
import { getBusinesses, getSectors } from "@/lib/places";
import { BusinessFolders } from "./business-folders";
import { NeedsPanel } from "./needs-panel";
import { SectorIcon } from "./place-bits";
import { FeaturedStrip } from "./featured-strip";

/*
  The Business section is a finder first: readers start from what they need today (a plumber, a car
  accessories shop, somewhere to eat), land on the right list and open the business itself. Nothing here leads to the map
  first; museums and parks are under Map › Sights. Business news sits below.
  Each group lists sub-categories by web address; ones that don't exist (or were renamed) are skipped.
*/
const NEEDS: {
  key: string;
  title: (t: Translate) => string;
  hint: (t: Translate) => string;
  main: string;
  tone: BoldTone;
  slugs: string[];
}[] = [
  {
    key: "home",
    title: (t) => t("Fix & improve my home"),
    hint: (t) => t("Leaks, wiring, gates, CCTV and more"),
    main: "services",
    tone: "pandan",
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
    tone: "marigold",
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
    tone: "satay",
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
    tone: "gula",
    slugs: ["car-workshop", "laundry", "hair-beauty", "printing", "tuition"],
  },
  {
    key: "health",
    title: (t) => t("Health & care"),
    hint: (t) => t("Clinics, pharmacies, dentists and vets"),
    main: "health",
    tone: "cream",
    slugs: ["clinic", "pharmacy", "dentist", "vet"],
  },
  {
    key: "stay",
    title: (t) => t("Stay & keep fit"),
    hint: (t) => t("Hotels, homestays and gyms"),
    main: "stays",
    tone: "pandan",
    slugs: ["hotel", "homestay", "gym-sports"],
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
      <NeedsPanel lead={t("Shops and services around Melaka with opening hours, reviews from real customers and directions. Type what you need, or pick below.")}>
        <nav className="business-shortcuts flex flex-wrap gap-2" aria-label={t("Shortcuts")}>
          <Shortcut href="/business/directory?open=1" icon={<Clock className="size-4" aria-hidden />} label={tc(t("Open now"))} />
          <Shortcut href="/business/directory?sort=rating" icon={<Star className="size-4" aria-hidden />} label={tc(t("Top rated"))} />
          <Shortcut href="/business/directory?sort=newest" icon={<Sparkles className="size-4" aria-hidden />} label={tc(t("Newly added"))} />
          <Shortcut href="/map" icon={<MapPinned className="size-4" aria-hidden />} label={tc(t("On the map"))} />
        </nav>
      </NeedsPanel>

      <FeaturedStrip />

      <Suspense fallback={null}>
        <LocalBusinesses />
      </Suspense>

      <section className="business-needs flex flex-col gap-3" aria-labelledby="business-needs-title">
        <SectionTitle id="business-needs-title">{tc(t("Browse by what you need"))}</SectionTitle>
        <ScrollEffect effect="rise" className="business-need-groups grid grid-cols-1 gap-x-4 gap-y-2 md:grid-cols-2 xl:grid-cols-3">
          {groups.map((group) => (
            <article key={group.key} data-rise className={`need-group need-group-${group.key} flex min-w-0 flex-col gap-4 p-5 ${FOLDER_SHAPE} ${BOLD_TONE[group.tone]}`}>
              <header className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-1">
                  <h3 className="headline text-2xl">{tc(group.title(t))}</h3>
                  <p className="text-sm">{group.hint(t)}</p>
                </div>
                {bySlug.has(group.main) ? (
                  <Link
                    href={`/business/category/${group.main}`}
                    className="need-group-all inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-gula-900 text-coconut transition-transform hover:translate-x-1 motion-reduce:transition-none"
                    aria-label={t("See all in {group}", { group: group.title(t) })}
                    title={t("See all")}
                  >
                    <ArrowRight className="size-5" aria-hidden />
                  </Link>
                ) : null}
              </header>
              <ul className="flex flex-wrap gap-2">
                {group.items.map((sector) => (
                  <li key={sector.slug}>
                    <NeedLink sector={sector} t={t} />
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </ScrollEffect>
      </section>

      <section className="business-owner-cta flex flex-col items-start gap-3 rounded-3xl bg-marigold-100 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6 dark:bg-gula-900">
        <div className="flex flex-col gap-1">
          <h2 className="headline text-2xl text-gula-900 sm:text-3xl dark:text-coconut">
            {tc(t("Run a business in Melaka?"))}
          </h2>
          <p className="text-sm text-gula-800 dark:text-santan-200">
            {t(
              "Add it for free so neighbours can find you. Our team checks every listing before it goes up.",
            )}
          </p>
        </div>
        <PillLink href="/business/add" tone="dark" className="shrink-0">
          <Plus className="size-4" aria-hidden />
          {tc(t("Add a business"))}
        </PillLink>
      </section>

      <section
        className="business-news flex flex-col gap-4"
        aria-labelledby="business-news-title"
      >
        <SectionTitle id="business-news-title">{tc(t("Business news"))}</SectionTitle>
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
      className="business-shortcut inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white/10 px-4 text-sm font-bold text-white ring-1 ring-white/25 hover:bg-white/20"
    >
      {icon}
      {label}
    </Link>
  );
}

/** One category inside a group. The number shows only when there is something to find. */
function NeedLink({ sector, t }: { sector: Sector; t: Translate }) {
  const count = sector.places_count ?? 0;
  return (
    <Link
      href={categoryHref(sector)}
      className="need-link inline-flex min-h-11 items-center gap-2 rounded-full border border-current/40 px-4 py-1.5 text-sm font-semibold hover:bg-current/10"
      title={count ? plural(t, count, "{count} business", "{count} businesses") : t("Be the first")}
    >
      <SectorIcon icon={sector.icon} className="size-4 shrink-0" />
      {sector.name}
      {count ? <span className="font-extrabold tabular-nums">{count}</span> : null}
    </Link>
  );
}

/** Businesses as businesses: a few to know, each opening its own page, then the whole directory. */
async function LocalBusinesses() {
  const [result, t, tc] = await Promise.all([getBusinesses({ sort: "recommended", perPage: 6 }), getServerT(), getServerTitleCase()]);
  if (!result?.data.length) return null;
  return (
    <section className="business-local flex flex-col gap-3" aria-labelledby="business-local-title">
      <SectionTitle id="business-local-title" lead={t("Their story, every branch, reviews and news on one page.")} href="/business/directory" more={tc(t("Business directory"))}>
        {tc(t("Local businesses"))}
      </SectionTitle>
      <ScrollEffect effect="rise">
        <BusinessFolders cards={result.data} />
      </ScrollEffect>
    </section>
  );
}
