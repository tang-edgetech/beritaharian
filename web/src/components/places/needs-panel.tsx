import { IconRow } from "@/components/design/icon-row";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import { msg } from "@/i18n/translate";
import { categoryHref } from "@/lib/place-links";
import { getSectors } from "@/lib/places";
import type { ReactNode } from "react";
import { NeedSearch } from "./need-search";
import { SectorIcon } from "./place-bits";

/** The six needs people come with, each opening its category. A category that was removed is skipped. */
const NEEDS = [
  { slug: "services", label: msg("Fix my home"), icon: "wrench" },
  { slug: "food-drink", label: msg("Eat"), icon: "utensils" },
  { slug: "shops", label: msg("Shop"), icon: "shopping-bag" },
  { slug: "health", label: msg("Health"), icon: "stethoscope" },
  { slug: "car-workshop", label: msg("Car"), icon: "car" },
  { slug: "stays", label: msg("Stay"), icon: "bed-double" },
];

/** "What do you need today?": the search box and the six needs, on Home and at the top of Businesses. */
export async function NeedsPanel({ lead, children }: { lead: string; children?: ReactNode }) {
  const [t, tc, sectors] = await Promise.all([getServerT(), getServerTitleCase(), getSectors()]);
  const items = NEEDS.flatMap(({ slug, label, icon }) => {
    const sector = sectors.find((s) => s.slug === slug);
    return sector ? [{ key: slug, href: categoryHref(sector), label: tc(t(label)), icon: <SectorIcon icon={icon} /> }] : [];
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
      <IconRow label={t("Browse by what you need")} items={items} />
      {children}
    </section>
  );
}
