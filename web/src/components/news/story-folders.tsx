import { FolderCard } from "@/components/design/folder-card";
import { CATEGORY_BOLD, shareTones } from "@/components/design/tones";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import { formatDate } from "@/lib/format";
import { articleHref } from "@/lib/news";
import type { PublicArticle } from "@cendol/api-client";
import { MediaImage } from "./media-image";
import { PromotionTag } from "./promotion-tag";
import { TruthBadge } from "./truth-badge";

type Size = "lead" | "wide" | "normal";

/**
 * Card sizes that always fill rows of three: big + small, three small, small + big, three small, and again.
 * A row is swapped when it would leave one story alone on the last row.
 */
export function folderSizes(count: number, withLead: boolean): Size[] {
  if (count === 1) return [withLead ? "lead" : "wide"];
  if (count === 3) return [withLead ? "lead" : "wide", "normal", "wide"]; // the first one takes a whole row
  const rows: Size[][] = [
    [withLead ? "lead" : "wide", "normal"],
    ["normal", "normal", "normal"],
    ["normal", "wide"],
    ["normal", "normal", "normal"],
  ];
  const sizes: Size[] = [];
  for (let i = 0; sizes.length < count; i++) {
    const left = count - sizes.length;
    let row = i < rows.length ? rows[i] : i % 2 ? rows[1] : ["wide", "normal"] as Size[];
    if (left === 2 && row.length === 3) row = ["normal", "wide"];
    else if (left === 3 && row.length === 2) row = rows[1];
    else if (left === 4 && row.length === 3) row = ["normal", "wide"];
    sizes.push(...row);
  }
  return sizes;
}

interface StoryFoldersProps {
  articles: PublicArticle[];
  /** Name the first card "Lead Story": page one of the newest stories. */
  withLead: boolean;
  /** On one section's page every story has the same colour, so there the colours take turns. */
  mixColours: boolean;
  /** Heading level that fits the page around it. */
  as?: "h2" | "h3";
}

/** Stories as folder cards in changing sizes. The colour is the section's, and a card looks finished without a photo. */
export async function StoryFolders({ articles, withLead, mixColours, as = "h2" }: StoryFoldersProps) {
  const [lang, t, tc] = await Promise.all([getLang(), getServerT(), getServerTitleCase()]);
  const sizes = folderSizes(articles.length, withLead);
  const tones = shareTones(articles.map((a) => CATEGORY_BOLD[a.category?.color ?? "pandan"]), mixColours);
  return (
    <ul className="story-folders rise-list grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
      {articles.map((article, index) => {
        const size = sizes[index];
        const lead = size === "lead";
        const section = article.category ? tc(article.category.name) : null;
        const alone = index === 0 && (articles.length === 1 || articles.length === 3);
        const span = alone ? "sm:col-span-2 lg:col-span-3" : lead ? "sm:col-span-2" : size === "wide" ? "lg:col-span-2" : "";
        return (
          <li key={article.slug} className={`flex min-w-0 ${span}`}>
            <FolderCard
              as={as}
              className="flex-1"
              href={articleHref(article)}
              title={article.title}
              lang={article.lang}
              size={size}
              {...tones[index]}
              text={size === "normal" ? null : article.excerpt}
              media={article.cover ? <MediaImage media={article.cover} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" priority={lead} /> : null}
              eyebrow={
                <>
                  <span>{[lead ? tc(t("Lead story")) : null, section].filter(Boolean).join(" · ")}</span>
                  {article.is_promotion ? <PromotionTag /> : null}
                  <TruthBadge plain label={article.truth_label === "verified" ? null : article.truth_label} breaking={article.is_breaking} />
                </>
              }
              footer={[article.area?.name, formatDate(article.published_at, lang)].filter(Boolean).join(" · ")}
            />
          </li>
        );
      })}
    </ul>
  );
}
