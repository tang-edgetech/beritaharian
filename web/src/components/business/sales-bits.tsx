"use client";

import { errorMessage } from "@/components/account/auth-ui";
import { readerApi } from "@/lib/auth";
import { downloadAsReader } from "@/lib/downloads";
import type { InvoiceRef, OwnerInvoiceStatus, PlacementStage, SubscriptionStatus } from "@cendol/api-client";
import { Check, Copy, Download, Loader2 } from "lucide-react";
import { useT } from "@/i18n/client";
import { Fragment, useCallback, useEffect, useState, type ReactNode } from "react";

/* Pieces shared by the owner's Plan, Promote, Invoices and Stats tabs. */

const TONE = {
  good: "bg-pandan-100 text-pandan-800 dark:bg-pandan-900 dark:text-pandan-100",
  wait: "bg-marigold-100 text-marigold-800 dark:bg-gula-800 dark:text-marigold-100",
  bad: "bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200",
  quiet: "bg-santan-200 text-santan-800 dark:bg-santan-800 dark:text-santan-100",
} as const;
export type Tone = keyof typeof TONE;

export function StatusPill({ tone, children, className }: { tone: Tone; children: ReactNode; className?: string }) {
  return <span className={`status-pill is-${tone} inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-bold whitespace-nowrap ${TONE[tone]} ${className ?? ""}`}>{children}</span>;
}

export function invoiceTone(invoice: Pick<InvoiceRef, "status" | "is_overdue">): Tone {
  const map: Record<OwnerInvoiceStatus, Tone> = { issued: "wait", partially_paid: "wait", paid: "good", credited: "quiet", void: "quiet" };
  return invoice.is_overdue ? "bad" : map[invoice.status];
}

export function placementTone(stage: PlacementStage): Tone {
  if (stage === "live" || stage === "upcoming" || stage === "scheduled") return "good";
  if (stage === "review" || stage === "awaiting_payment") return "wait";
  if (stage === "rejected") return "bad";
  return "quiet";
}

export function subscriptionTone(status: SubscriptionStatus, stopping = false): Tone {
  if (status === "active") return stopping ? "wait" : "good";
  if (status === "pending" || status === "past_due") return "wait";
  return "quiet";
}

/** "2026-11-26" for today in Melaka, for date inputs and limits. */
export function todayInMelaka(offsetDays = 0): string {
  const date = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** Loads one owner endpoint; `reload` fetches it again after a change. */
export function useOwnerData<T>(path: string) {
  const [state, setState] = useState<{ path: string; data: T | null; error: string | null } | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let live = true;
    readerApi
      .get<{ data: T }>(path)
      .then((r) => live && setState({ path, data: r.data, error: null }))
      .catch((e) => live && setState({ path, data: null, error: errorMessage(e) }));
    return () => {
      live = false;
    };
  }, [path, round]);

  const reload = useCallback(() => setRound((n) => n + 1), []);
  const current = state?.path === path ? state : null;
  return { data: current?.data ?? null, error: current?.error ?? null, loading: !current, reload };
}

export function PanelSkeleton() {
  return <div className="panel-skeleton h-56 animate-pulse rounded-card bg-santan-100 dark:bg-santan-900" aria-busy />;
}

/** Copies a value (account number, reference) and says so for a moment. */
export function CopyButton({ value, label }: { value: string; label: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard
          ?.writeText(value)
          .then(() => setCopied(true))
          .catch(() => undefined);
      }}
      aria-label={copied ? t("{label}: copied", { label }) : label}
      title={copied ? t("Copied") : label}
      className={`copy-button inline-flex size-8 shrink-0 items-center justify-center rounded-full hover:bg-santan-100 dark:hover:bg-santan-800 ${copied ? "is-copied text-pandan-700 dark:text-pandan-300" : ""}`}
    >
      {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
      <span className="sr-only" aria-live="polite">
        {copied ? t("Copied") : ""}
      </span>
    </button>
  );
}

/** Downloads a PDF that needs the sign-in (invoice, receipt), with a plain message if it fails. */
export function DownloadButton({ path, filename, children, small = false }: { path: string; filename: string; children: ReactNode; small?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go() {
    setBusy(true);
    setError(null);
    try {
      await downloadAsReader(path, filename);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="download-button-wrap inline-flex flex-col gap-1">
      <button
        type="button"
        onClick={go}
        disabled={busy}
        className={`download-button inline-flex items-center gap-1.5 rounded-full border border-santan-300 font-bold hover:bg-santan-100 disabled:opacity-60 dark:border-santan-700 dark:hover:bg-santan-800 ${small ? "h-8 px-3 text-xs" : "h-10 px-4 text-sm"}`}
      >
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />}
        {children}
      </button>
      {error ? (
        <span className="download-error text-xs text-red-700 dark:text-red-400" role="alert">
          {error}
        </span>
      ) : null}
    </span>
  );
}

/**
 * A titled block inside a tab. `scope` (the place id) goes into the heading id, because Next keeps
 * hidden copies of visited pages and the same tab for another place must not reuse it.
 */
export function PanelSection({ name, scope, title, lead, actions, children }: { name: string; scope: string; title: string; lead?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  const titleId = `${name}-${scope}-title`;
  return (
    <section className={`panel-section ${name} flex flex-col gap-3`} aria-labelledby={titleId}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h2 id={titleId} className="font-display text-lg font-black">
            {title}
          </h2>
          {lead ? <p className="text-sm text-santan-600 dark:text-santan-300">{lead}</p> : null}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export const buttonClass = {
  primary: "inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-gula-900 px-4 text-sm font-bold text-coconut hover:bg-gula-800 disabled:opacity-60 dark:bg-marigold-400 dark:text-gula-900 dark:hover:bg-marigold-300",
  secondary: "inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-santan-300 px-4 text-sm font-bold hover:bg-santan-100 disabled:opacity-60 dark:border-santan-700 dark:hover:bg-santan-800",
  quiet: "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60 dark:text-red-300 dark:hover:bg-red-950",
};

/**
 * Puts elements into a translated sentence, e.g. a bold date into "Paid until {date}.": withNodes(translated, { date: <strong>…</strong> }).
 * Call t() without the vars you pass here, so the {placeholders} are still in the text.
 */
export function withNodes(text: string, nodes: Record<string, ReactNode>): ReactNode {
  return text.split(/(\{\w+\})/g).map((part, i) => {
    const key = /^\{(\w+)\}$/.exec(part)?.[1];
    return <Fragment key={i}>{key && key in nodes ? nodes[key] : part}</Fragment>;
  });
}
