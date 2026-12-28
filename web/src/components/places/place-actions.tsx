"use client";

import { REVIEW_STATUS_LABEL } from "@/lib/place-links";
import { usePlaceStatus } from "@/lib/place-status";
import { ImagePlus, PenLine, Store } from "lucide-react";
import Link from "@/components/site/link";
import { useT, useTitleCase } from "@/i18n/client";

/**
 * "Write a review" and "Own this place?" boxes. They change once we know who is looking:
 * someone who already reviewed sees their review's status, an owner sees "Manage this place".
 */
export function PlaceActions({ slug, placeId, base, isClaimed }: { slug: string; placeId: string; base: string; isClaimed: boolean }) {
  const t = useT();
  const tc = useTitleCase();
  const { status, signedIn } = usePlaceStatus(slug);
  const mine = status?.my_review;
  const claim = status?.my_claim;

  return (
    <div className="place-actions flex flex-col gap-3">
      {status?.is_manager ? (
        <Link
          href={`/my-business/${placeId}/listing`}
          className="place-manage-link inline-flex h-12 items-center justify-center gap-2 rounded-full bg-pandan-700 px-5 font-bold text-white hover:bg-pandan-800"
        >
          <Store className="size-5" aria-hidden />
          {tc(t("Manage this place"))}
        </Link>
      ) : mine && mine.status !== "returned" ? (
        <div className="place-my-review flex flex-col gap-1 rounded-card bg-santan-100 p-4 text-sm dark:bg-santan-900">
          <p className="font-bold text-gula-900 dark:text-coconut">{t("You reviewed this place")}</p>
          <p>
            <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-bold ${REVIEW_STATUS_LABEL[mine.status]?.tone ?? ""}`}>{REVIEW_STATUS_LABEL[mine.status] ? tc(t(REVIEW_STATUS_LABEL[mine.status].label)) : mine.status}</span>
          </p>
          <Link href="/account/reviews" className="font-semibold text-pandan-700 underline underline-offset-4 dark:text-pandan-300">
            {tc(t("See your reviews"))}
          </Link>
        </div>
      ) : (
        <Link
          href={`${base}/write-review`}
          className="place-write-review inline-flex h-12 items-center justify-center gap-2 rounded-full bg-gula-900 px-5 font-bold text-coconut hover:bg-gula-800 dark:bg-marigold-400 dark:text-gula-900 dark:hover:bg-marigold-300"
        >
          <PenLine className="size-5" aria-hidden />
          {mine?.status === "returned" ? tc(t("Write your review again")) : tc(t("Write a review"))}
        </Link>
      )}
      <Link
        href={`${base}/add-photos`}
        className="place-add-photos inline-flex h-11 items-center justify-center gap-2 rounded-full border-2 border-gula-900 px-5 font-bold text-gula-900 hover:bg-santan-100 dark:border-santan-200 dark:text-coconut dark:hover:bg-santan-800"
      >
        <ImagePlus className="size-5" aria-hidden />
        {tc(t("Add photos"))}
      </Link>
      {mine?.status === "returned" && mine.moderation_note ? (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">{t("Your last review was sent back: {note}", { note: mine.moderation_note })}</p>
      ) : null}

      {status?.is_manager ? null : claim?.status === "pending" ? (
        <p className="place-claim-status rounded-xl bg-marigold-50 px-4 py-3 text-sm dark:bg-gula-900">{t("We're checking your claim for this place. We'll email you when it's done.")}</p>
      ) : !isClaimed || (signedIn && claim?.status === "rejected") ? (
        <Link href={`${base}/claim`} className="place-claim-link flex items-center gap-3 rounded-card bg-marigold-100 p-4 hover:bg-marigold-200 dark:bg-gula-900 dark:hover:bg-gula-800">
          <Store className="size-6 shrink-0 text-gula-900 dark:text-marigold-400" aria-hidden />
          <span className="flex flex-col">
            <span className="font-display font-black text-gula-900 dark:text-coconut">{tc(t("Is this your business?"))}</span>
            <span className="text-sm text-santan-700 dark:text-santan-300">{t("Claim it free to update details, reply to reviews and post offers.")}</span>
          </span>
        </Link>
      ) : null}
    </div>
  );
}
