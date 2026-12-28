import { WhatsOnStrip } from "@/components/events/whats-on-strip";
import { businessMetadata, loadBusiness } from "@/components/business-page/load-business";
import { PlaceStories } from "@/components/places/place-stories";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import type { RouteParams } from "@/types/routes";
import type { Metadata } from "next";

type Props = { params: RouteParams<"slug"> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getServerT();
  return businessMetadata(params, "news", (name) => t("News and events from {name}", { name }));
}

/** The News & Events tab: what's coming up, then stories that feature the business. */
export default async function BusinessNewsPage({ params }: Props) {
  const [business, t, tc] = await Promise.all([loadBusiness(params), getServerT(), getServerTitleCase()]);
  if (!business) return null;
  const empty = !business.events?.length && !business.stories?.length;
  return (
    <div className="business-news-page site-container flex w-full flex-col gap-10 pt-8">
      {business.events?.length ? <WhatsOnStrip events={business.events} id="business-events" title={tc(t("Coming up at {name}", { name: business.name }))} /> : null}
      <PlaceStories stories={business.stories} />
      {empty ? <p className="rounded-card bg-santan-100 p-6 text-santan-700 dark:bg-santan-900 dark:text-santan-200">{t("No news or events from {name} yet.", { name: business.name })}</p> : null}
    </div>
  );
}
