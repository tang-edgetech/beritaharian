import { ArrowLink } from "@/components/design/buttons";
import { MediaImage } from "@/components/news/media-image";
import { TruthBadge } from "@/components/news/truth-badge";
import Link from "@/components/site/link";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import { eventDateText, eventHref, priceText } from "@/lib/event-links";
import { getEvents } from "@/lib/events";
import { formatDate } from "@/lib/format";
import { articleHref } from "@/lib/news";
import type { PublicArticle } from "@cendol/api-client";

/** The top story across the whole screen with a slanted side: its photo, or plain colour when it has none. The next event sits on that side. */
export async function HomeHero({ article }: { article: PublicArticle }) {
  const [lang, t, tc, events] = await Promise.all([getLang(), getServerT(), getServerTitleCase(), getEvents({ when: "upcoming", perPage: 1 })]);
  const event = events?.data[0];
  return (
    <section className={`home-hero relative isolate overflow-hidden bg-gula-800 text-coconut ${article.cover ? "has-photo" : ""}`} aria-label={t("Top story")}>
      <div className="home-hero-slant absolute -z-10 bg-satay-600">
        {article.cover ? <MediaImage media={article.cover} sizes="(min-width: 1024px) 50vw, 100vw" priority className="size-full object-cover" /> : null}
      </div>
      <div className={`site-container flex flex-col gap-10 pb-10 lg:min-h-128 lg:flex-row lg:items-end lg:justify-between lg:py-14 ${article.cover ? "pt-60" : "pt-8"}`}>
        <article className="home-hero-story flex min-w-0 flex-col items-start gap-4 lg:w-1/2 lg:self-center">
          <p className="flex flex-wrap items-center gap-3 text-sm font-semibold">
            <span className="rounded-full bg-marigold-400 px-3 py-1 font-extrabold text-gula-900">{tc(t("Top story"))}</span>
            {article.category ? <span>{tc(article.category.name)}</span> : null}
            <TruthBadge plain label={article.truth_label === "verified" ? null : article.truth_label} breaking={article.is_breaking} />
          </p>
          <h2 lang={article.lang} className="headline text-4xl sm:text-5xl xl:text-6xl">
            <Link href={articleHref(article)} className="decoration-2 underline-offset-4 hover:underline">
              {article.title}
            </Link>
          </h2>
          {article.excerpt ? (
            <p lang={article.lang} className="line-clamp-3 max-w-prose sm:text-lg">
              {article.excerpt}
            </p>
          ) : null}
          <ArrowLink href={articleHref(article)} className="home-hero-read" aria-label={t("Read: {title}", { title: article.title })}>
            {tc(t("Read the story"))}
          </ArrowLink>
          <p className="text-sm">{[article.area?.name, formatDate(article.published_at, lang)].filter(Boolean).join(" · ")}</p>
        </article>

        {event ? (
          <article className="home-hero-event group relative flex w-full max-w-sm gap-4 rounded-card bg-coconut p-3 text-gula-900 shadow-xl lg:w-72 lg:flex-col">
            {event.cover ? <MediaImage media={event.cover} sizes="(min-width: 1024px) 288px, 112px" className="aspect-square w-28 shrink-0 rounded-xl object-cover lg:aspect-video lg:w-full" /> : null}
            <div className="flex min-w-0 flex-col gap-1 self-center lg:self-stretch lg:px-1 lg:pb-1">
              <p className="text-sm font-semibold text-satay-700">{tc(t("What's on"))}</p>
              <h3 className="headline text-xl">
                <Link href={eventHref(event.slug)} className="after:absolute after:inset-0 after:rounded-card group-hover:underline">
                  {event.title}
                </Link>
              </h3>
              <p className="text-sm">{[event.schedule_note ?? eventDateText(lang, event, false), priceText(t, event.price_type, event.price_text)].filter(Boolean).join(" · ")}</p>
            </div>
          </article>
        ) : null}
      </div>
    </section>
  );
}
