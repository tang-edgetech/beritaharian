import type { PlaceCard } from "@cendol/api-client";
import { SectionTitle } from "@/components/design/section-title";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import type { Translate } from "@/i18n/translate";
import { getPlaces } from "@/lib/places";
import { BusinessFolders } from "../places/business-folders";

/*
  The Food section also shows businesses, so readers who come for food find some even on a quiet news day.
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
    href: "/business/category/food-drink",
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
      className="section-places flex flex-col gap-3"
      aria-labelledby="section-places-title"
    >
      <SectionTitle id="section-places-title" href={section.href} more={tc(section.more(t))}>
        {tc(section.title(t))}
      </SectionTitle>
      <BusinessFolders cards={cards} mixColours />
    </section>
  );
}
