import { IconRow } from "@/components/design/icon-row";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import { msg } from "@/i18n/translate";
import { categoryHref } from "@/lib/place-links";
import { getSectors } from "@/lib/places";
import type { ReactNode } from "react";
import { NeedRows } from "./need-rows";
import { NeedSearch } from "./need-search";
import { SectorIcon } from "./place-bits";

/** The six needs people come with, each opening its category. A category that was removed is skipped. */
const NEEDS = [
  { slug: "services", label: msg("Fix my home"), hint: msg("Leaks, wiring, gates, CCTV and more"), icon: "wrench" },
  { slug: "food-drink", label: msg("Eat"), hint: msg("From hawker stalls to cafes"), icon: "utensils" },
  { slug: "shops", label: msg("Shop"), hint: msg("Vehicle, home, hobby, tech and fashion"), icon: "shopping-bag" },
  { slug: "health", label: msg("Health"), hint: msg("Clinics, pharmacies, dentists and vets"), icon: "stethoscope" },
  { slug: "car-workshop", label: msg("Car"), hint: msg("Workshops, tyres and car wash"), icon: "car" },
  { slug: "stays", label: msg("Stay"), hint: msg("Hotels, homestays and gyms"), icon: "bed-double" },
];

/** "What do you need today?": the search box and the six needs, as big rows on Home and as icons at the top of Businesses. */
export async function NeedsPanel({ lead, rows = false, children }: { lead: string; rows?: boolean; children?: ReactNode }) {
  const [t, tc, sectors] = await Promise.all([getServerT(), getServerTitleCase(), getSectors()]);
  const items = NEEDS.flatMap(({ slug, label, hint, icon }) => {
    const sector = sectors.find((s) => s.slug === slug);
    return sector ? [{ key: slug, href: categoryHref(sector), label: tc(t(label)), hint: t(hint), icon: <SectorIcon icon={icon} /> }] : [];
  });
  return (
    <section className="needs-panel flex min-w-0 flex-col gap-5 rounded-3xl bg-pandan-900 p-5 text-white sm:p-8 dark:bg-pandan-950" aria-labelledby="needs-panel-title">
      <div className="flex flex-col gap-1">
        <h2 id="needs-panel-title" className="headline text-3xl sm:text-4xl">
          {tc(t("What do you need today?"))}
        </h2>
        <p className="text-pandan-100">{lead}</p>
      </div>
      <div className="needs-panel-search">
        <NeedSearch />
      </div>
      {rows ? <NeedRows label={t("Browse by what you need")} items={items} /> : <IconRow label={t("Browse by what you need")} items={items} />}
      {children}
    </section>
  );
}
