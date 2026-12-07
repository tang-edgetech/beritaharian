"use client";

import type { PublicReview } from "@cendol/api-client";
import { useLang, useT, useTitleCase } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import { MessageSquareReply } from "lucide-react";
import { formatDate } from "@/lib/format";
import { MediaImage } from "../news/media-image";
import { SwipeRow } from "../site/swipe-row";
import { Stars, VerifiedVisit } from "./place-bits";
import { ReviewTools } from "./review-tools";

const SUB_LABELS: Record<string, string> = { service: msg("Service"), value: msg("Value"), cleanliness: msg("Cleanliness") };

/** One review as everyone sees it. Helpful / report buttons appear for signed-in readers. */
export function ReviewItem({ review, slug }: { review: PublicReview; slug: string }) {
  const t = useT();
  const tc = useTitleCase();
  const lang = useLang();
  const subs = Object.entries(review.sub_ratings ?? {}).filter(([, v]) => v);
  return (
    <article className="review-item flex flex-col gap-3 border-b border-santan-200 py-5 last:border-b-0 dark:border-santan-800" id={`review-${review.id}`}>
      <header className="review-item-head flex flex-wrap items-center gap-x-3 gap-y-1">
        <Stars value={review.rating} />
        <span className="font-bold text-gula-900 dark:text-coconut">{review.author_name}</span>
        {review.is_verified_visit ? <VerifiedVisit /> : null}
        <span className="text-sm text-santan-500">
          {review.visited_on ? t("Visited {date}", { date: formatDate(review.visited_on, lang) }) : null}
          {review.branch_label ? ` · ${review.branch_label}` : null}
        </span>
      </header>
      {review.title ? <h3 className="review-item-title font-display text-lg font-extrabold text-gula-900 dark:text-coconut">{review.title}</h3> : null}
      <p className="review-item-body whitespace-pre-line text-santan-800 dark:text-santan-100">{review.body}</p>
      {subs.length ? (
        <ul className="review-item-subs flex flex-wrap gap-x-4 gap-y-1 text-sm text-santan-600 dark:text-santan-300">
          {subs.map(([key, value]) => (
            <li key={key}>
              {SUB_LABELS[key] ? t(SUB_LABELS[key]) : key}: <span className="font-bold tabular-nums">{value}/5</span>
            </li>
          ))}
        </ul>
      ) : null}
      {review.photos.length ? (
        <SwipeRow
          label={t("Photos")}
          swipeBelow={Infinity}
          free
          gap={8}
          listClassName="review-item-photos flex gap-2 overflow-x-auto"
          slideClassName="w-28"
          items={review.photos.map((photo) => ({
            key: photo.id,
            node: (
              <a href={photo.large ?? photo.card ?? "#"} target="_blank" rel="noreferrer" className="block" title={t("Open the full photo")}>
                <MediaImage media={photo} sizes="128px" className="size-28 rounded-xl object-cover" />
              </a>
            ),
          }))}
        />
      ) : null}
      {review.reply ? (
        <div className="review-item-reply flex gap-3 rounded-xl bg-santan-100 p-4 dark:bg-santan-900">
          <MessageSquareReply className="mt-0.5 size-5 shrink-0 text-pandan-700 dark:text-pandan-300" aria-hidden />
          <div className="flex flex-col gap-1">
            <p className="text-sm font-bold text-gula-900 dark:text-coconut">{tc(t("Reply from the owner"))}</p>
            <p className="whitespace-pre-line text-sm text-santan-700 dark:text-santan-200">{review.reply.body}</p>
          </div>
        </div>
      ) : null}
      <ReviewTools reviewId={review.id} slug={slug} helpfulCount={review.helpful_count} />
    </article>
  );
}
