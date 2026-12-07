import type { PlaceCard } from "@cendol/api-client";
import { ChevronRight } from "lucide-react";
import Link from "@/components/site/link";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import type { Translate } from "@/i18n/translate";
import { getPlaces } from "@/lib/places";
import { PlaceCardItem } from "../places/place-bits";

/*
  The Food and Business news sections also show places from Peta Melaka, so readers who come
  for food or local businesses find them even on a quiet news day.
*/
const SECTIONS: Record<
  string,
  {
    sectors: string[];
    title: (t: Translate) => string;
    more: (t: Translate) => string;
    href: string;
  }
> = {
  food: {
    sectors: ["food-drink"],
    title: (t) => t("Places to eat and drink"),
    more: (t) => t("All food & drink"),
    href: "/places/food-drink",
  },
  business: {
    sectors: ["services", "shops", "stays", "health"],
    title: (t) => t("Local businesses"),
    more: (t) => t("All places"),
    href: "/places",
  },
};

export async function SectionPlaces({ category }: { category: string }) {
  const section = SECTIONS[category];
  if (!section) return null;
  const [t, tc, pages] = await Promise.all([
    getServerT(),
    getServerTitleCase(),
    Promise.all(
      section.sectors.map((sector) =>
        getPlaces({ sector, sort: "recommended", page: 1 }),
      ),
    ),
  ]);

  // one card per place (a chain shows once), taking turns between kinds so one kind doesn't fill the strip
  const lists = pages.map((p) => p?.data ?? []);
  const seen = new Set<string>();
  const cards: PlaceCard[] = [];
  for (let i = 0; cards.length < 9 && lists.some((l) => l.length > i); i++) {
    for (const list of lists) {
      const card = list[i];
      if (card && !seen.has(card.business_id) && cards.length < 9) {
        seen.add(card.business_id);
        cards.push(card);
      }
    }
  }
  if (!cards.length) return null;

  return (
    <section
      className="section-places flex flex-col gap-4"
      aria-labelledby="section-places-title"
    >
      <div className="flex items-end justify-between gap-3 border-b border-santan-200 pb-2 dark:border-santan-800">
        <h2 id="section-places-title" className="text-xl font-black">
          {tc(section.title(t))}
        </h2>
        <Link
          href={section.href}
          className="inline-flex items-center gap-0.5 text-sm font-bold text-pandan-700 hover:underline dark:text-pandan-300"
        >
          {tc(section.more(t))}
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <li key={card.id}>
            <PlaceCardItem card={card} compact />
          </li>
        ))}
      </ul>
    </section>
  );
}
