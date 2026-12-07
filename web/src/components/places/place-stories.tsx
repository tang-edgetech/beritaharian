import type { PlaceStory } from "@cendol/api-client";
import Link from "@/components/site/link";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import { formatDate } from "@/lib/format";
import { articleHref } from "@/lib/news";
import { ImagePlaceholder, MediaImage } from "../news/media-image";
import { PromotionTag } from "../news/promotion-tag";

/** Stories that feature this place: openings, anniversaries, promotions. */
export async function PlaceStories({ stories }: { stories: PlaceStory[] | undefined }) {
  if (!stories?.length) return null;
  const [t, tc, lang] = await Promise.all([getServerT(), getServerTitleCase(), getLang()]);
  return (
    <section className="place-stories flex flex-col gap-3" aria-labelledby="place-stories-title">
      <h2 id="place-stories-title" className="border-b-2 border-gula-900 pb-1 font-display text-xl font-black dark:border-santan-200">
        {tc(t("In the news"))}
      </h2>
      <ul className="flex flex-col">
        {stories.map((story) => (
          <li key={story.slug} className="place-story flex gap-3 border-b border-santan-200 py-3 last:border-0 dark:border-santan-800">
            <Link href={articleHref(story)} className="w-24 shrink-0 overflow-hidden rounded-lg" tabIndex={-1} aria-hidden>
              {story.cover ? <MediaImage media={story.cover} sizes="96px" className="aspect-[4/3] w-full object-cover" /> : <ImagePlaceholder className="aspect-[4/3] w-full" />}
            </Link>
            <span className="flex min-w-0 flex-col gap-1">
              {story.is_promotion ? <PromotionTag /> : null}
              <Link href={articleHref(story)} className="font-display leading-snug font-extrabold text-gula-900 hover:underline dark:text-coconut">
                {story.title}
              </Link>
              <span className="text-xs text-santan-500">{[story.category?.name, formatDate(story.published_at, lang)].filter(Boolean).join(" · ")}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
