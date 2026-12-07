"use client";

import { AuditListing } from "@/components/logs/audit-listing";
import { ArticleForm } from "@/components/news/article-form";
import { ArticleTranslationForm } from "@/components/news/article-translation-form";
import { WorkflowPanel } from "@/components/news/workflow-panel";
import { PageHeader } from "@/components/page-header";
import { RouteTabs } from "@/components/route-tabs";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { TRANSLATION_LANGUAGES, useEnabledLanguages } from "@/lib/languages";
import type { AdminArticle, ArticleRevision } from "@cendol/api-client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { notFound, useParams } from "next/navigation";
import { useState } from "react";

const TABS = ["edit", ...TRANSLATION_LANGUAGES.map((l) => l.tab), "history", "activity"];

function HistoryTab({ id }: { id: string }) {
  const query = useQuery({
    queryKey: ["article-revisions", id],
    queryFn: () => api.get<{ data: ArticleRevision[] }>(`admin/news/articles/${id}/revisions`).then((r) => r.data),
  });
  if (query.isPending) return <Skeleton className="h-48 w-full rounded-xl" />;
  if (query.isError) return <p className="panel-card">{query.error.message}</p>;

  return (
    <ol className="revision-list flex flex-col gap-3">
      {query.data.map((revision, index) => (
        <li key={revision.id} className="revision-item panel-card flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium">{revision.editor}</span>
            <span className="text-muted-foreground">{formatDateTime(revision.created_at)}</span>
            {revision.is_public_correction ? <StatusBadge tone="warning">Public Correction</StatusBadge> : null}
            {index === 0 ? <StatusBadge tone="good">Current Version</StatusBadge> : null}
          </div>
          {revision.change_note ? <p className="text-sm">{revision.change_note}</p> : null}
          <p className="revision-headline font-heading font-bold">{revision.snapshot.title}</p>
          {TRANSLATION_LANGUAGES.map((l) => {
            const headline = revision.snapshot.translations?.[l.code]?.title;
            return headline ? (
              <p key={l.code} className={`revision-headline-translated revision-headline-${l.code} font-heading text-sm font-semibold text-muted-foreground`}>
                {l.short}: <span lang={l.htmlLang}>{headline}</span>
              </p>
            ) : null;
          })}
          <p className="text-xs text-muted-foreground">
            {[revision.snapshot.category, revision.snapshot.area, revision.snapshot.tags.join(", ")].filter(Boolean).join(" · ")}
          </p>
        </li>
      ))}
    </ol>
  );
}

/** The English version beside the Bahasa Melayu or Chinese form, so translators can read what they are translating. */
function EnglishReference({ article }: { article: AdminArticle }) {
  return (
    <aside className="article-english-reference panel-card flex flex-col gap-3 lg:sticky lg:top-4" aria-labelledby="english-reference-title">
      <h2 id="english-reference-title" className="panel-card-title">
        English Version
      </h2>
      <p className="font-heading font-bold">{article.title || "No headline yet"}</p>
      {article.excerpt ? <p className="text-sm text-muted-foreground">{article.excerpt}</p> : null}
      <p className="text-xs text-muted-foreground">English is the source. Change facts there first, then update this version to match.</p>
      <Button variant="outline" size="sm" asChild>
        <Link href={`/news/${article.id}/edit`}>Open the English Version</Link>
      </Button>
    </aside>
  );
}

export default function ArticleDetailPage() {
  const { id, tab } = useParams<{ id: string; tab: string }>();
  const { can } = useAuth();
  const [dirty, setDirty] = useState(false);
  const languages = useEnabledLanguages();

  const query = useQuery({
    queryKey: ["article", id],
    queryFn: () => api.get<{ data: AdminArticle }>(`admin/news/articles/${id}`).then((r) => r.data),
  });

  if (!TABS.includes(tab)) notFound();
  const translation = TRANSLATION_LANGUAGES.find((l) => l.tab === tab);

  const article = query.data;
  const tabs = [
    { href: `/news/${id}/edit`, label: article?.actions?.includes("edit") === false ? "Story" : "Edit" },
    // only languages switched on in Settings › General get a tab (a turned-off one still opens from its address)
    ...languages.map((l) => ({ href: `/news/${id}/${l.tab}`, label: l.tabLabel })),
    { href: `/news/${id}/history`, label: "Versions" },
    ...(can("audit.view") ? [{ href: `/news/${id}/activity`, label: "Activity" }] : []),
  ];

  return (
    <>
      <PageHeader
        back="/news"
        backLabel="Stories"
        title={article ? article.title || "Untitled Draft" : <Skeleton className="h-8 w-80" />}
        description={article ? `${article.category?.name ?? "No category yet"} · ${article.reading_minutes} min read · last changed ${formatDateTime(article.updated_at)}` : null}
      />
      <RouteTabs tabs={tabs} label="Story sections" />
      {query.isPending ? (
        <Skeleton className="h-96 w-full rounded-xl" />
      ) : query.isError ? (
        <div className="panel-card text-center">
          <p className="font-medium">{query.error.message}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => query.refetch()}>
            Try Again
          </Button>
        </div>
      ) : article ? (
        <>
          {tab === "edit" ? (
            <div className="article-detail grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
              <ArticleForm key={`${article.id}-${article.updated_at}`} article={article} onSaved={() => undefined} onDirtyChange={setDirty} />
              <WorkflowPanel article={article} dirty={dirty} />
            </div>
          ) : null}
          {translation ? (
            <div className="article-detail grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
              <ArticleTranslationForm
                key={`${article.id}-${translation.code}-${article.updated_at}`}
                article={article}
                language={translation.code}
                onDirtyChange={setDirty}
              />
              <EnglishReference article={article} />
            </div>
          ) : null}
          {tab === "history" ? <HistoryTab id={article.id} /> : null}
          {tab === "activity" ? <AuditListing name={`article-activity-${article.id}`} extraQuery={{ "filter[subject_article]": article.id }} showAreaFilter={false} /> : null}
        </>
      ) : null}
    </>
  );
}
