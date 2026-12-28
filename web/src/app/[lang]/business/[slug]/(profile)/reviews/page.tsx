import { businessMetadata, loadBusiness } from "@/components/business-page/load-business";
import { SectionHeading } from "@/components/business-page/section-heading";
import { RatingSummary } from "@/components/places/place-sections";
import { ReviewsList } from "@/components/places/reviews-list";
import Link from "@/components/site/link";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import { businessHref } from "@/lib/place-links";
import type { RouteParams, SearchParams } from "@/types/routes";
import { PenLine } from "lucide-react";
import type { Metadata } from "next";

type Props = { params: RouteParams<"slug">; searchParams: SearchParams };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getServerT();
  return businessMetadata(params, "reviews", (name) => t("Reviews of {name}", { name }));
}

/** The Reviews tab: the score, then every review with sort, stars and pages. */
export default async function BusinessReviewsPage({ params, searchParams }: Props) {
  const [business, t, tc] = await Promise.all([loadBusiness(params), getServerT(), getServerTitleCase()]);
  if (!business) return null;
  return (
    <section id="reviews" className="business-reviews site-container flex w-full flex-col gap-5 pt-8" aria-labelledby="business-reviews-title">
      <SectionHeading
        id="business-reviews-title"
        action={
          <Link href={businessHref(business.slug, "write-review")} className="mb-1 inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-gula-900 px-4 text-sm font-bold text-coconut hover:bg-gula-800 dark:bg-marigold-400 dark:text-gula-900">
            <PenLine className="size-4" aria-hidden />
            {tc(t("Write a review"))}
          </Link>
        }
      >
        {tc(t("Reviews"))}
      </SectionHeading>
      {business.rating_count ? (
        <>
          <RatingSummary place={business} t={t} tc={tc} />
          <ReviewsList place={business} path={businessHref(business.slug, "reviews")} searchParams={searchParams} />
        </>
      ) : (
        <p className="rounded-card bg-santan-100 p-5 text-santan-700 dark:bg-santan-900 dark:text-santan-200">{t("No reviews yet. Been there? Be the first to say how it was.")}</p>
      )}
      <p className="text-xs text-santan-500">{t("Every review here comes with proof of a visit: a receipt checked by our team or a check-in at the place.")}</p>
    </section>
  );
}
