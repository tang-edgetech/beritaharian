import { toneFor } from "@/components/news/category-tone";
import { MediaImage } from "@/components/news/media-image";
import { PromotionTag } from "@/components/news/promotion-tag";
import { RichText } from "@/components/news/rich-text";
import { FeaturedPlaces } from "@/components/places/featured-places";
import { ShareButtons } from "@/components/news/share-buttons";
import { TruthBadge } from "@/components/news/truth-badge";
import { ViewCounter } from "@/components/news/view-counter";
import { alternatesFor, intlLocale, localePath } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import { msg } from "@/i18n/translate";
import { formatDateTime, formatLongDate } from "@/lib/format";
import { articleHref, getArticle, sectionHref } from "@/lib/news";
import { SITE_URL } from "@/lib/site-info";
import type { RouteParams } from "@/types/routes";
import { ExternalLink, PencilLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/site/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";

type Props = { params: RouteParams<"category" | "slug"> };

/** The API sends the English name of each kind of source; these are shown in the reader's language. */
const SOURCE_KINDS: Record<string, string> = {
  "Official statement": msg("Official statement"),
  Witness: msg("Witness"),
  Document: msg("Document"),
  "Other media": msg("Other media"),
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = await getArticle(slug);
  const lang = await getLang();
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  if (!page || page === "not-found") return { title: tc(t("Story not found")) };
  const { article } = page;
  return {
    title: article.title,
    description: article.excerpt ?? undefined,
    // a story not yet translated points search engines to the English page
    alternates: article.origin?.url
      ? // a partner's story: their page is the original
        { ...alternatesFor(lang, articleHref(article)), canonical: article.origin.url }
      : alternatesFor(lang, articleHref(article), { onlyEnglish: lang !== "en" && article.lang === "en" }),
    openGraph: {
      type: "article",
      title: article.title,
      description: article.excerpt ?? undefined,
      publishedTime: article.published_at ?? undefined,
      authors: [article.origin?.name ?? article.author.name],
      images: article.cover?.large ? [{ url: article.cover.large, alt: article.cover.alt }] : undefined,
    },
    twitter: { card: "summary_large_image" },
  };
}

export default function ArticlePage({ params }: Props) {
  return (
    <Suspense fallback={<ArticleSkeleton />}>
      <ArticleContent params={params} />
    </Suspense>
  );
}

async function ArticleContent({ params }: Props) {
  const { category, slug } = await params;
  const page = await getArticle(slug);
  const lang = await getLang();
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  if (page === "not-found") notFound();
  if (!page) {
    return (
      <div className="site-container py-16">
        <h1 className="page-heading">{t("This story is taking a moment")}</h1>
        <p className="page-lead mt-2">{t("We couldn't load it. Please refresh in a minute.")}</p>
      </div>
    );
  }

  const { article, related } = page;
  // the category in the link changed (e.g. an editor moved the story): send readers to the right address
  if (article.category && article.category.slug !== category) permanentRedirect(localePath(lang, articleHref(article)));

  const tone = toneFor(article.category?.color);
  // on a Bahasa Melayu or Chinese page, a story with no translation yet is shown in English with a short note
  const onlyEnglish = lang !== "en" && article.lang === "en";
  const storyLang = onlyEnglish ? "en" : undefined;
  const structured = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.title,
    inLanguage: intlLocale(article.lang),
    datePublished: article.published_at,
    dateModified: article.updated_at ?? article.published_at,
    author: [{ "@type": "Person", name: article.author.name }],
    image: article.cover?.large ? [article.cover.large] : undefined,
    description: article.excerpt ?? undefined,
    articleSection: article.category?.name,
    mainEntityOfPage: `${SITE_URL}${localePath(onlyEnglish ? "en" : lang, articleHref(article))}`,
    publisher: { "@type": "NewsMediaOrganization", name: "Cendol Satay", url: SITE_URL, logo: { "@type": "ImageObject", url: `${SITE_URL}/brand/cendol-satay-pin-icon.png` } },
  };

  return (
    <article className="article-page flex flex-col gap-10 pt-6 pb-4">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, "\\u003c") }} />
      <ViewCounter slug={article.slug} />

      <header className="article-header site-container flex flex-col gap-4">
        <nav className="article-breadcrumb flex flex-wrap items-center gap-2 text-sm" aria-label={t("Breadcrumb")}>
          <Link href="/news" className="text-santan-500 hover:underline">
            {tc(t("News"))}
          </Link>
          <span aria-hidden className="text-santan-400">/</span>
          {article.category ? (
            <Link href={sectionHref(article.category.slug)} className={`font-bold ${tone.text} hover:underline`}>
              {article.category.name}
            </Link>
          ) : null}
          {article.area ? (
            <>
              <span aria-hidden className="text-santan-400">·</span>
              <Link href={`/areas/${article.area.slug}`} className="text-santan-600 hover:underline dark:text-santan-300">
                {article.area.name}
              </Link>
            </>
          ) : null}
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          {article.is_promotion ? <PromotionTag size="md" /> : null}
          <TruthBadge label={article.truth_label} breaking={article.is_breaking} />
        </div>
        {onlyEnglish ? (
          <p className="article-english-note w-fit rounded-full bg-marigold-100 px-3 py-1 text-sm font-semibold text-gula-900 dark:bg-gula-800 dark:text-marigold-100">
            {t("This story is only available in English for now.")}
          </p>
        ) : null}
        <h1 lang={storyLang} className="article-title font-display text-3xl leading-[1.12] font-black text-balance text-gula-900 sm:text-5xl dark:text-coconut">{article.title}</h1>
        {article.excerpt ? <p lang={storyLang} className="article-excerpt text-lg text-santan-600 sm:text-xl dark:text-santan-300">{article.excerpt}</p> : null}
        <div className="article-meta flex flex-wrap items-center justify-between gap-4 border-y border-santan-200 py-3 dark:border-santan-800">
          <div className="flex flex-col text-sm">
            <span className="font-bold text-gula-900 dark:text-coconut">{article.origin ? t("From {name}", { name: article.origin.name }) : t("By {name}", { name: article.author.name })}</span>
            <span className="text-santan-500">
              {article.published_at ? <time dateTime={article.published_at}>{formatLongDate(article.published_at, lang)}</time> : null} · {t("{minutes} min read", { minutes: article.reading_minutes })}
            </span>
          </div>
          <ShareButtons title={article.title} path={localePath(lang, articleHref(article))} />
        </div>
      </header>

      <div className="article-layout site-container grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="article-column flex min-w-0 flex-col gap-10">
      {article.cover ? (
        <figure className="article-cover flex flex-col gap-2">
          <MediaImage media={article.cover} sizes="(min-width: 1024px) 1024px, 100vw" priority className="aspect-[16/9] w-full rounded-card object-cover" />
          {article.cover.caption || article.cover.credit ? (
            <figcaption className="text-sm text-santan-500">
              <span lang={storyLang}>{article.cover.caption}</span>
              {article.cover.credit ? <span className="ml-1 text-santan-400">{t("Photo: {credit}", { credit: article.cover.credit })}</span> : null}
            </figcaption>
          ) : null}
        </figure>
      ) : null}

      <div className="article-main flex flex-col gap-10">
        {article.truth_label === "developing" ? (
          <p className="developing-note rounded-card border-l-4 border-satay-500 bg-gula-50 px-5 py-4 text-sm text-gula-800 dark:bg-gula-900 dark:text-gula-100">
            <strong>{t("This story is developing.")}</strong> {t("It was published quickly because it matters now. Our verifiers are still checking the facts, and we will update it.")}
          </p>
        ) : null}

        {article.is_promotion ? (
          <p className="promotion-note rounded-card border-l-4 border-marigold-400 bg-marigold-50 px-5 py-4 text-sm text-gula-800 dark:bg-gula-900 dark:text-gula-100">
            <strong>{t("This is a promotion.")}</strong> {t("A business paid for or arranged this story. Our newsroom still checked the facts before it went up.")}
          </p>
        ) : null}

        <RichText doc={article.body} lang={storyLang} />

        {article.origin ? (
          <p className="article-origin rounded-card border-l-4 border-santan-300 bg-santan-50 px-5 py-4 text-sm text-gula-800 dark:bg-gula-900 dark:text-gula-100">
            {t("Originally published by {name}.", { name: article.origin.name })}{" "}
            {article.origin.url ? (
              <a href={article.origin.url} target="_blank" rel="noopener" className="font-semibold text-satay-700 underline dark:text-marigold-300">
                {tc(t("Read the original"))}
              </a>
            ) : null}
          </p>
        ) : null}

        <FeaturedPlaces places={article.businesses ?? []} />

        {article.corrections?.length ? (
          <section className="article-corrections flex flex-col gap-3 rounded-card bg-santan-100 p-5 dark:bg-santan-900" aria-labelledby="corrections-title">
            <h2 id="corrections-title" className="flex items-center gap-2 font-display text-lg font-extrabold text-gula-900 dark:text-coconut">
              <PencilLine className="size-5" aria-hidden />
              {tc(t("Corrections"))}
            </h2>
            <ul className="flex flex-col gap-2 text-sm">
              {article.corrections.map((c, i) => (
                <li key={i}>
                  <span className="text-santan-500">{formatDateTime(c.at, lang)}:</span> <span lang={storyLang}>{c.note}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {article.sources?.length ? (
          <section className="article-sources flex flex-col gap-3" aria-labelledby="sources-title">
            <h2 id="sources-title" className="font-display text-lg font-extrabold text-gula-900 dark:text-coconut">
              {tc(t("Sources"))}
            </h2>
            <ul className="flex flex-col gap-2 text-sm">
              {article.sources.map((s, i) => (
                <li key={i} className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-xs font-bold tracking-wide text-santan-500 uppercase">{SOURCE_KINDS[s.kind] ? tc(t(SOURCE_KINDS[s.kind])) : s.kind}</span>
                  {s.url ? (
                    <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 font-medium text-pandan-700 underline underline-offset-4 dark:text-pandan-300">
                      {s.label}
                      <ExternalLink className="size-3.5" aria-hidden />
                    </a>
                  ) : (
                    <span className="font-medium">{s.label}</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {article.tags?.length ? (
          <ul className="article-tags flex flex-wrap gap-2" aria-label={t("Topics")}>
            {article.tags.map((tag) => (
              <li key={tag.slug}>
                <Link href={`/topics/${tag.slug}`} className="inline-flex h-8 items-center rounded-full bg-santan-100 px-3 text-sm font-medium text-santan-700 hover:bg-santan-200 dark:bg-santan-800 dark:text-santan-200">
                  #{tag.name}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="article-share-end flex flex-col gap-3 border-t border-santan-200 pt-6 dark:border-santan-800">
          <p className="font-display font-extrabold text-gula-900 dark:text-coconut">{t("Know someone who should see this?")}</p>
          <ShareButtons title={article.title} path={localePath(lang, articleHref(article))} />
        </div>
      </div>

        </div>

        <aside className="article-aside flex flex-col gap-5 lg:sticky lg:top-32" aria-label={t("More from Cendol Satay")}>
          {related.length ? (
            <section className="related-stories flex flex-col gap-1 rounded-card border border-santan-200 p-4 dark:border-santan-800" aria-labelledby="related-title">
              <h2 id="related-title" className="font-display text-lg font-black text-gula-900 dark:text-coconut">
                {tc(t("More like this"))}
              </h2>
              <ul className="flex flex-col">
                {related.map((r) => (
                  <li key={r.slug} className="related-story flex flex-col gap-1 border-b border-santan-200 py-3 last:border-0 dark:border-santan-800">
                    <Link href={articleHref(r)} className="font-display leading-snug font-extrabold text-gula-900 hover:underline dark:text-coconut">
                      {r.title}
                    </Link>
                    <span className="text-xs text-santan-500">{[r.category?.name, r.published_at ? formatLongDate(r.published_at, lang) : null].filter(Boolean).join(" · ")}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <section className="article-aside-actions flex flex-col gap-3 rounded-card bg-santan-100 p-4 dark:bg-santan-900" aria-labelledby="aside-actions-title">
            <h2 id="aside-actions-title" className="font-display text-lg font-black text-gula-900 dark:text-coconut">
              {tc(t("Something happening near you?"))}
            </h2>
            <p className="text-sm text-santan-600 dark:text-santan-300">{t("See live alerts for floods, road hazards and more, or tell us what you saw.")}</p>
            <div className="flex flex-wrap gap-2">
              <Link href="/alerts" className="inline-flex h-9 items-center rounded-full bg-gula-900 px-4 text-sm font-bold text-coconut hover:bg-gula-800 dark:bg-marigold-400 dark:text-gula-900">
                {tc(t("Live alerts"))}
              </Link>
              <Link href="/report" className="inline-flex h-9 items-center rounded-full border border-santan-300 px-4 text-sm font-bold hover:bg-santan-200 dark:border-santan-700 dark:hover:bg-santan-800">
                {tc(t("Report something"))}
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </article>
  );
}

function ArticleSkeleton() {
  return (
    <div className="article-skeleton site-container flex flex-col gap-4 py-8" aria-hidden>
      <div className="h-4 w-32 animate-pulse rounded bg-santan-200 dark:bg-santan-800" />
      <div className="h-12 w-full animate-pulse rounded bg-santan-200 dark:bg-santan-800" />
      <div className="h-12 w-2/3 animate-pulse rounded bg-santan-200 dark:bg-santan-800" />
      <div className="mt-4 aspect-[16/9] w-full animate-pulse rounded-card bg-santan-200 dark:bg-santan-800" />
    </div>
  );
}
