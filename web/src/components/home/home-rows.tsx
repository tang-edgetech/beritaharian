import { SectionTitle } from "@/components/design/section-title";
import { ScrollEffect } from "@/components/motion/scroll-effect";
import { StoryFolders } from "@/components/news/story-folders";
import { BusinessFolders } from "@/components/places/business-folders";
import { NeedsPanel } from "@/components/places/needs-panel";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import { getBusinesses } from "@/lib/places";
import type { HomeSection, PublicArticle } from "@cendol/api-client";

/** The most read stories today. "Hari ini" stays in Bahasa Melayu in every language, as part of the brand. */
export async function TodayStories({ articles }: { articles: PublicArticle[] }) {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  if (!articles.length) return null;
  return (
    <section className="home-today site-container flex flex-col gap-3" aria-labelledby="home-today-title">
      <SectionTitle id="home-today-title" lead={tc(t("Most read today"))} href="/news" more={tc(t("All news"))}>
        <span lang="ms">Hari ini</span>
      </SectionTitle>
      <ScrollEffect effect="rise">
        <StoryFolders articles={articles} withLead={false} mixColours={false} as="h3" />
      </ScrollEffect>
    </section>
  );
}

const MORE_STORIES = 6;

/** The newest story of every section first, then their second ones, until the rows are full. A story shows once. */
export async function MoreStories({ sections, shown }: { sections: HomeSection[]; shown: PublicArticle[] }) {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  const seen = new Set(shown.map((a) => a.slug));
  const stories: PublicArticle[] = [];
  const deepest = Math.max(0, ...sections.map((s) => s.articles.length));
  for (let i = 0; i < deepest; i++) {
    for (const section of sections) {
      const article = section.articles[i];
      if (!article || seen.has(article.slug) || stories.length >= MORE_STORIES) continue;
      seen.add(article.slug);
      stories.push(article);
    }
  }
  if (!stories.length) return null;
  return (
    <section className="home-more-stories site-container flex flex-col gap-3" aria-labelledby="home-more-stories-title">
      <SectionTitle id="home-more-stories-title" lead={t("The latest from every section.")} href="/news" more={tc(t("All news"))}>
        {tc(t("Around Melaka"))}
      </SectionTitle>
      <ScrollEffect effect="rise">
        <StoryFolders articles={stories} withLead={false} mixColours={false} as="h3" />
      </ScrollEffect>
    </section>
  );
}

/** Businesses on Home: what do you need, then three to know. The best rated ones once enough have reviews. */
export async function HomeBusinesses() {
  const [t, tc, rated, recommended] = await Promise.all([getServerT(), getServerTitleCase(), getBusinesses({ sort: "rating", perPage: 3 }), getBusinesses({ sort: "recommended", perPage: 3 })]);
  const best = (rated?.data ?? []).filter((c) => c.rating_count > 0);
  const top = best.length === 3;
  const cards = top ? best : (recommended?.data ?? []);
  return (
    <div className="home-businesses site-container flex flex-col gap-8">
      <NeedsPanel rows lead={t("Local shops and services with opening hours, directions and reviews from real customers.")} />
      {cards.length ? (
        <section className="flex flex-col gap-3" aria-labelledby="home-businesses-title">
          <SectionTitle id="home-businesses-title" href={top ? "/business/directory?sort=rating" : "/business/directory"} more={tc(t("More businesses"))}>
            {top ? tc(t("Top rated in Melaka")) : tc(t("Local businesses"))}
          </SectionTitle>
          <ScrollEffect effect="rise">
            <BusinessFolders cards={cards} />
          </ScrollEffect>
        </section>
      ) : null}
    </div>
  );
}
