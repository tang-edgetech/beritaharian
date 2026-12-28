import { businessMetadata, loadBusiness } from "@/components/business-page/load-business";
import { SectionHeading } from "@/components/business-page/section-heading";
import { BranchDetail } from "@/components/places/place-branch";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import type { RouteParams } from "@/types/routes";
import { MapView } from "@cendol/map";
import type { Metadata } from "next";

type Props = { params: RouteParams<"slug"> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getServerT();
  return businessMetadata(params, "branches", (name) => t("Where to find {name}", { name }));
}

/** The Branches & Map tab: every branch with its address, directions, phone, full week of hours and map. */
export default async function BusinessBranchesPage({ params }: Props) {
  const [business, t, tc] = await Promise.all([loadBusiness(params), getServerT(), getServerTitleCase()]);
  if (!business) return null;
  const many = business.locations.length > 1;
  return (
    <section className="business-branches-page site-container flex w-full flex-col gap-5 pt-8" aria-labelledby="business-branches-title">
      <SectionHeading id="business-branches-title">{many ? tc(t("{count} branches", { count: business.locations.length })) : tc(t("Where & when"))}</SectionHeading>
      {many ? (
        <MapView
          loadingLabel={t("Loading map…")}
          label={t("Map showing {name}", { name: business.name })}
          pins={business.locations.map((l) => ({ id: l.id, latitude: l.latitude, longitude: l.longitude, label: l.label ? `${business.name}, ${l.label}` : business.name, tone: business.sector?.color ?? "marigold" }))}
          fitToPins
          className="h-72 rounded-card border border-santan-200 sm:h-96 dark:border-santan-800"
        />
      ) : null}
      {business.locations.map((location) => (
        <BranchDetail key={location.id} location={location} name={business.name} slug={business.slug} tone={business.sector?.color} t={t} tc={tc} />
      ))}
    </section>
  );
}
