import { StatusBadge } from "@/components/status-badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TRANSLATION_LANGUAGES } from "@/lib/languages";
import { ARTICLE_STATUS, TRUTH_LABEL } from "@/lib/news";
import type { AdminArticle } from "@cendol/api-client";
import { Zap } from "lucide-react";

/** Status, plus the truth label and breaking flag readers will see. */
export function ArticleBadges({ article }: { article: Pick<AdminArticle, "status" | "truth_label" | "is_breaking" | "is_featured" | "is_live"> & { languages?: AdminArticle["languages"] } }) {
  const status = ARTICLE_STATUS[article.status];
  return (
    <span className="article-badges flex flex-wrap items-center gap-1">
      <StatusBadge tone={status.tone}>{article.status === "scheduled" && article.is_live ? "Live" : status.label}</StatusBadge>
      {article.is_breaking ? (
        <StatusBadge tone="danger">
          <Zap className="size-3" />
          Breaking
        </StatusBadge>
      ) : null}
      {article.is_live && article.truth_label && article.truth_label !== "verified" ? (
        <StatusBadge tone={TRUTH_LABEL[article.truth_label].tone}>{TRUTH_LABEL[article.truth_label].label}</StatusBadge>
      ) : null}
      {article.is_featured ? <StatusBadge tone="good">Lead Story</StatusBadge> : null}
      {TRANSLATION_LANGUAGES.filter((l) => article.languages?.includes(l.code)).map((l) => (
        <Tooltip key={l.code}>
          <TooltipTrigger asChild>
            <span className={`article-badge-language article-badge-${l.code} inline-flex`} tabIndex={0}>
              <StatusBadge tone="neutral">
                <span aria-hidden lang={l.htmlLang}>
                  {l.short}
                </span>
                <span className="sr-only">Has a {l.name} version</span>
              </StatusBadge>
            </span>
          </TooltipTrigger>
          <TooltipContent>Has a {l.name} version</TooltipContent>
        </Tooltip>
      ))}
    </span>
  );
}
