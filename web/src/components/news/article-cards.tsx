import { getLang, getServerT } from "@/i18n/server";
import { formatDate } from "@/lib/format";
import { articleHref } from "@/lib/news";
import type { PublicArticle } from "@cendol/api-client";
import Link from "@/components/site/link";
import { toneFor } from "./category-tone";
import { MediaImage } from "./media-image";
import { PromotionTag } from "./promotion-tag";
import { TruthBadge } from "./truth-badge";

function Kicker({ article }: { article: PublicArticle }) {
  const tone = toneFor(article.category?.color);
  return (
    <span className="article-kicker flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold tracking-wide uppercase">
      {article.category ? <span className={tone.text}>{article.category.name}</span> : null}
      {article.area ? <span className="text-santan-500 dark:text-santan-400">{article.area.name}</span> : null}
      {article.is_promotion ? <PromotionTag /> : null}
    </span>
  );
}

async function Byline({ article }: { article: PublicArticle }) {
  const lang = await getLang();
  const t = await getServerT();
  return (
    <span className="article-byline text-xs text-santan-500 dark:text-santan-400">
      {article.author.name} · {formatDate(article.published_at, lang)} · {t("{minutes} min read", { minutes: article.reading_minutes })}
    </span>
  );
}

/** Text-first row for search results and long lists. */
export function StoryRow({ article }: { article: PublicArticle }) {
  return (
    <article className="story-row group flex gap-4 border-b border-santan-200 py-4 last:border-0 dark:border-santan-800">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Kicker article={article} />
        <h3 className="story-row-title headline text-xl text-gula-900 dark:text-coconut">
          <Link href={articleHref(article)} lang={article.lang} className="hover:underline">
            {article.title}
          </Link>
        </h3>
        {article.excerpt ? <p className="line-clamp-2 text-sm text-santan-600 dark:text-santan-300">{article.excerpt}</p> : null}
        <span className="flex flex-wrap items-center gap-3">
          <Byline article={article} />
          <TruthBadge label={article.truth_label === "verified" ? null : article.truth_label} breaking={article.is_breaking} />
        </span>
      </div>
      {article.cover ? (
        <Link href={articleHref(article)} className="story-row-media w-28 shrink-0 overflow-hidden rounded-lg sm:w-40" tabIndex={-1} aria-hidden>
          <MediaImage media={article.cover} sizes="160px" className="aspect-[4/3] w-full object-cover" />
        </Link>
      ) : null}
    </article>
  );
}
