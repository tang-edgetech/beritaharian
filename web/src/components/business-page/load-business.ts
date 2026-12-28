import { alternatesFor } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import { businessHref, type BusinessPage } from "@/lib/place-links";
import { getBusiness } from "@/lib/places";
import type { BusinessProfile } from "@cendol/api-client";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

/** The business for a page of it: "not found" when there isn't one, null when it can't be loaded right now. */
export async function loadBusiness(params: Promise<{ slug: string }>): Promise<BusinessProfile | null> {
  const { slug } = await params;
  const business = await getBusiness(slug);
  if (business === "not-found") notFound();
  return business;
}

/** Title, description and picture for a business's pages. `name` turns the business's name into the tab's title. */
export async function businessMetadata(params: Promise<{ slug: string }>, page?: BusinessPage, name?: (name: string) => string): Promise<Metadata> {
  const { slug } = await params;
  const [business, t, tc, lang] = await Promise.all([getBusiness(slug), getServerT(), getServerTitleCase(), getLang()]);
  if (!business || business === "not-found") return { title: tc(t("Business not found")) };
  const where = business.locations[0]?.area?.name ?? "Melaka";
  const description = (business.description ?? t("{sector} in {area}.", { sector: business.sector?.name ?? t("Business"), area: where })).slice(0, 160);
  return {
    title: name ? name(business.name) : `${business.name} · ${business.sector?.name ?? t("Business")}`,
    description,
    alternates: alternatesFor(lang, businessHref(business.slug, page)),
    openGraph: { type: "website", title: business.name, description, images: business.photos[0]?.large ? [{ url: business.photos[0].large, alt: business.photos[0].alt }] : undefined },
  };
}
