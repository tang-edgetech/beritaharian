"use client";

import { errorMessage, FormMessage } from "@/components/account/auth-ui";
import { ConfirmDialog } from "@/components/site/confirm-dialog";
import Link from "@/components/site/link";
import { useLang, useT, useTitleCase } from "@/i18n/client";
import { localePath, type Lang } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import { readerApi } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import type { OwnerSite, OwnerSitePage } from "@cendol/api-client";
import { ArrowLeft, Eye, ExternalLink, LayoutTemplate, PenLine, Send, Sparkles, Undo2 } from "lucide-react";
import { useState } from "react";
import { buttonClass, PanelSection, PanelSkeleton, StatusPill, useOwnerData } from "../sales-bits";
import { STATE_INFO } from "./site-bits";
import { WebsiteContent } from "./website-content";
import { WebsitePreview } from "./website-preview";
import { WebsiteTemplate } from "./website-template";

export const WEBSITE_VIEWS = [
  { key: "", label: msg("Overview") },
  { key: "template", label: msg("Template & colour") },
  { key: "content", label: msg("Content") },
  { key: "preview", label: msg("Preview") },
] as const;

/**
 * Website tab: the owner's website hosted on Cendol Satay. Overview at /my-business/{id}/website,
 * then /website/template and /website/content, each its own address.
 */
export function WebsitePanel({ placeId, view }: { placeId: string; view: string }) {
  const t = useT();
  const tc = useTitleCase();
  const { data, error, loading, reload } = useOwnerData<OwnerSitePage>(`me/businesses/${placeId}/site`);
  const base = `/my-business/${placeId}/website`;

  if (loading) return <PanelSkeleton />;
  if (error || !data) return <FormMessage>{error ?? t("Something went wrong. Please try again.")}</FormMessage>;

  return (
    <div className="website-panel flex flex-col gap-6">
      {view ? (
        <Link href={base} className="back-link inline-flex items-center gap-1 self-start text-sm font-semibold text-santan-600 hover:underline dark:text-santan-300">
          <ArrowLeft className="size-4" aria-hidden />
          {tc(t("Back to your website"))}
        </Link>
      ) : null}
      <nav className="website-views flex flex-wrap gap-2" aria-label={t("Website steps")}>
        {WEBSITE_VIEWS.map((v) => (
          <Link
            key={v.key}
            href={v.key ? `${base}/${v.key}` : base}
            aria-current={view === v.key ? "page" : undefined}
            className={`inline-flex h-9 items-center rounded-full border px-3.5 text-sm font-bold ${view === v.key ? "border-gula-900 bg-gula-900 text-coconut dark:border-marigold-400 dark:bg-marigold-400 dark:text-gula-900" : "border-santan-300 hover:bg-santan-100 dark:border-santan-700 dark:hover:bg-santan-800"}`}
          >
            {tc(t(v.label))}
          </Link>
        ))}
      </nav>
      {view === "template" ? (
        <WebsiteTemplate placeId={placeId} page={data} onSaved={reload} />
      ) : view === "preview" ? (
        data.site ? <WebsitePreview placeId={placeId} /> : <StartFirst placeId={placeId} />
      ) : view === "content" ? (
        data.site ? (
          <WebsiteContent key={data.site.id} placeId={placeId} page={data} site={data.site} onSaved={reload} />
        ) : (
          <StartFirst placeId={placeId} />
        )
      ) : (
        <WebsiteOverview placeId={placeId} page={data} onChanged={reload} />
      )}
    </div>
  );
}

function StartFirst({ placeId }: { placeId: string }) {
  const t = useT();
  const tc = useTitleCase();
  return (
    <div className="flex flex-col items-start gap-3 rounded-card border border-dashed border-santan-300 p-6 dark:border-santan-700">
      <p>{t("Choose a template first. You can change it any time.")}</p>
      <Link href={`/my-business/${placeId}/website/template`} className={buttonClass.primary}>
        <LayoutTemplate className="size-4" aria-hidden />
        {tc(t("Choose a template"))}
      </Link>
    </div>
  );
}

function WebsiteOverview({ placeId, page, onChanged }: { placeId: string; page: OwnerSitePage; onChanged: () => void }) {
  const t = useT();
  const tc = useTitleCase();
  const lang = useLang();
  const [asking, setAsking] = useState<"submit" | "withdraw" | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const { site, problems, limits, plan } = page;
  const template = site ? page.templates.find((x) => x.key === site.template) : null;

  async function act() {
    if (!asking) return;
    setBusy(true);
    try {
      const r = await readerApi.post<{ message: string }>(`me/businesses/${placeId}/site/${asking}`);
      setMessage({ tone: "success", text: r.message });
      onChanged();
    } catch (e) {
      setMessage({ tone: "error", text: errorMessage(e) });
    } finally {
      setBusy(false);
      setAsking(null);
    }
  }

  const planLine = limits.website
    ? t("Your plan includes a website with up to {sections} sections on {pages}.", {
        sections: limits.sections,
        pages: limits.pages === 1 ? t("one page") : t("{count} pages", { count: limits.pages }),
      })
    : t("Your plan doesn't include a website yet. You can still build it now and publish when you upgrade.");

  return (
    <div className="website-overview flex flex-col gap-6">
      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}

      <PanelSection
        name="website-status"
        scope={placeId}
        title={tc(t("Your website"))}
        lead={t("A simple website for your business, hosted by Cendol Satay: no domain, server or developer needed.")}
      >
        {site ? (
          <div className="flex flex-col gap-4 rounded-card border border-santan-200 p-4 sm:p-5 dark:border-santan-800">
            <div className="flex flex-wrap items-center gap-3">
              <StatusPill tone={STATE_INFO[site.state].tone}>{tc(t(STATE_INFO[site.state].label))}</StatusPill>
              {template ? <span className="text-sm text-santan-600 dark:text-santan-300">{t("Template: {name}", { name: template.name })}</span> : null}
              {site.path ? <code className="rounded bg-santan-100 px-2 py-0.5 text-xs dark:bg-santan-900">cendolsatay.my{site.path}</code> : null}
            </div>
            <StateLine site={site} lang={lang} />
            {site.review_note && (site.state === "rejected" || site.state === "suspended") ? (
              <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">{t("Note from our team: {note}", { note: site.review_note })}</p>
            ) : null}
            {problems.length ? (
              <div className="rounded-xl bg-marigold-50 px-4 py-3 text-sm dark:bg-gula-900">
                <p className="font-bold">{t("Before you send it for review:")}</p>
                <ul className="mt-1 list-disc pl-5">
                  {problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Link href={`/my-business/${placeId}/website/content`} className={buttonClass.secondary}>
                <PenLine className="size-4" aria-hidden />
                {tc(t("Edit content"))}
              </Link>
              <Link href={`/my-business/${placeId}/website/template`} className={buttonClass.secondary}>
                <LayoutTemplate className="size-4" aria-hidden />
                {tc(t("Change template"))}
              </Link>
              {site.review === "pending" ? (
                <button type="button" className={buttonClass.secondary} onClick={() => setAsking("withdraw")}>
                  <Undo2 className="size-4" aria-hidden />
                  {tc(t("Take back from review"))}
                </button>
              ) : site.status !== "suspended" ? (
                <button type="button" className={buttonClass.primary} disabled={problems.length > 0} title={problems[0]} onClick={() => setAsking("submit")}>
                  <Send className="size-4" aria-hidden />
                  {tc(site.status === "live" ? t("Send changes for review") : t("Send for review"))}
                </button>
              ) : null}
              <Link href={`/my-business/${placeId}/website/preview`} className={buttonClass.secondary}>
                <Eye className="size-4" aria-hidden />
                {tc(t("Preview"))}
              </Link>
              {site.is_online && site.path ? (
                <a href={localePath(lang, site.path)} target="_blank" rel="noreferrer" className={buttonClass.secondary}>
                  <ExternalLink className="size-4" aria-hidden />
                  {tc(t("Open your website"))}
                </a>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-3 rounded-card border border-dashed border-santan-300 p-6 dark:border-santan-700">
            <p>{t("Pick a template, fill in a few sections (most details come from your listing), and send it to us. We check it and put it online.")}</p>
            <Link href={`/my-business/${placeId}/website/template`} className={buttonClass.primary}>
              <LayoutTemplate className="size-4" aria-hidden />
              {tc(t("Start your website"))}
            </Link>
          </div>
        )}
      </PanelSection>

      <PanelSection name="website-plan" scope={placeId} title={tc(t("What your plan includes"))}>
        <div className="flex flex-col gap-2 text-sm">
          <p>
            {plan ? <strong>{plan.name}. </strong> : null}
            {planLine}
          </p>
          {plan && !plan.is_free ? <p className="text-santan-600 dark:text-santan-300">{t("That works out at about {price} a day.", { price: plan.price_per_day })}</p> : null}
          <Link href={`/my-business/${placeId}/plan`} className="inline-flex items-center gap-1 self-start font-bold text-pandan-700 hover:underline dark:text-pandan-300">
            <Sparkles className="size-4" aria-hidden />
            {tc(t("Compare plans"))}
          </Link>
          <p className="text-santan-600 dark:text-santan-300">{t("Need a layout beyond our templates? Custom designs start from {price}. Ask us for a quote.", { price: page.custom_layout_from })}</p>
        </div>
      </PanelSection>

      {site && site.status !== "draft" ? (
        <PanelSection name="website-stats" scope={placeId} title={tc(t("Visits"))}>
          <p className="inline-flex items-center gap-2 text-sm">
            <Eye className="size-4 text-santan-500" aria-hidden />
            {t("{count} visits since it went live.", { count: site.views })}
          </p>
        </PanelSection>
      ) : null}

      <ConfirmDialog
        open={asking !== null}
        title={asking === "withdraw" ? tc(t("Take it back from review?")) : tc(t("Send your website for review?"))}
        confirmLabel={asking === "withdraw" ? tc(t("Take back")) : tc(t("Send"))}
        cancelLabel={tc(t("Not now"))}
        danger={false}
        busy={busy}
        onConfirm={act}
        onCancel={() => setAsking(null)}
      >
        {asking === "withdraw"
          ? t("Our team won't check it until you send it again. You can keep editing either way.")
          : t("We check websites within one working day. What's online now stays as it is until we approve the new version.")}
      </ConfirmDialog>
    </div>
  );
}

function StateLine({ site, lang }: { site: OwnerSite; lang: Lang }) {
  const t = useT();
  const text =
    site.state === "in_review" || site.state === "live_update_pending"
      ? t("Sent for review on {date}. We'll let you know when it's checked.", { date: formatDate(site.submitted_at, lang) })
      : site.state === "live"
        ? t("Online since {date}.", { date: formatDate(site.published_at, lang) })
        : site.state === "offline"
          ? t("Your plan has ended, so the website is offline. Renew your plan to bring it back.")
          : site.state === "suspended"
            ? t("Our team has paused your website. Fix what the note says and contact us.")
            : site.state === "rejected"
              ? t("Our team asked for changes. Edit and send it again.")
              : t("Not online yet. Send it for review when it's ready.");
  return <p className="text-sm">{text}</p>;
}
