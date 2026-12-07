"use client";

import { errorMessage, FormMessage } from "@/components/account/auth-ui";
import { readerApi } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import type { OwnerInvoice } from "@cendol/api-client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "@/components/site/link";
import { useLang, useT, useTitleCase } from "@/i18n/client";
import { useEffect, useState } from "react";
import { invoiceTone, PanelSection, PanelSkeleton, StatusPill } from "./sales-bits";

interface InvoicePage {
  data: OwnerInvoice[];
  meta: { current_page: number; last_page: number; total: number };
}

/** Invoices tab: every invoice for this place, newest first. Each opens on its own page. */
export function InvoicesPanel({ placeId }: { placeId: string }) {
  const t = useT();
  const tc = useTitleCase();
  const lang = useLang();
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{ key: string; data: InvoicePage | null; error: string | null } | null>(null);
  const key = `${placeId}:${page}`;

  useEffect(() => {
    let live = true;
    readerApi
      .get<InvoicePage>(`me/businesses/${placeId}/invoices`, { page })
      .then((r) => live && setResult({ key, data: r, error: null }))
      .catch((e) => live && setResult({ key, data: null, error: errorMessage(e) }));
    return () => {
      live = false;
    };
  }, [placeId, page, key]);

  const current = result?.key === key ? result : null;
  if (!current) return <PanelSkeleton />;
  if (current.error || !current.data) return <FormMessage>{current.error ?? t("We couldn't load your invoices.")}</FormMessage>;
  const { data: invoices, meta } = current.data;

  return (
    <PanelSection name="invoices-list" scope={placeId} title={tc(t("Invoices"))} lead={t("Invoices for your plan and promotions. Open one to see how to pay, upload a bank slip or download the PDF.")}>
      {invoices.length ? (
        <ul className="invoice-list flex flex-col gap-2">
          {invoices.map((inv) => {
            const owing = inv.balance_sen > 0 && (inv.status === "issued" || inv.status === "partially_paid");
            return (
              <li key={inv.number}>
                <Link
                  href={`/my-business/${placeId}/invoices/${encodeURIComponent(inv.number)}`}
                  className={`invoice-row flex flex-wrap items-center gap-x-4 gap-y-1 rounded-card border bg-white p-4 text-sm hover:shadow-md dark:bg-santan-900 ${inv.is_overdue ? "is-overdue border-red-300 dark:border-red-800" : "border-santan-200 dark:border-santan-800"}`}
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-bold text-gula-900 dark:text-coconut">{inv.number}</span>
                    <span className="text-santan-500">
                      {formatDate(inv.issue_date, lang)}
                      {owing && inv.due_date ? ` · ${t("due {date}", { date: formatDate(inv.due_date, lang) })}` : ""}
                    </span>
                  </span>
                  <span className="flex flex-col items-end tabular-nums">
                    <span className="font-bold">{inv.total}</span>
                    {owing ? <span className={inv.is_overdue ? "font-semibold text-red-700 dark:text-red-300" : "text-santan-500"}>{t("{balance} to pay", { balance: inv.balance })}</span> : null}
                  </span>
                  <StatusPill tone={invoiceTone(inv)}>{inv.is_overdue ? t("Overdue · {status}", { status: inv.status_label }) : inv.status_label}</StatusPill>
                  <ChevronRight className="size-5 shrink-0 text-santan-400" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-card bg-santan-100 p-5 text-sm text-santan-600 dark:bg-santan-900 dark:text-santan-300">
          {t("No invoices yet. When you choose a paid plan or book a promotion, its invoice shows here.")}
        </p>
      )}

      {meta.last_page > 1 ? (
        <nav className="invoice-pager flex items-center justify-between gap-4 border-t border-santan-200 pt-4 dark:border-santan-800" aria-label={t("More invoices")}>
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="pager-link inline-flex h-10 items-center gap-1 rounded-full border border-santan-300 px-4 text-sm font-semibold hover:bg-santan-100 disabled:invisible dark:border-santan-700 dark:hover:bg-santan-800">
            <ChevronLeft className="size-4" aria-hidden />
            {tc(t("Newer"))}
          </button>
          <span className="text-sm text-santan-500 tabular-nums">
            {t("Page {page} of {pages}", { page: meta.current_page, pages: meta.last_page })}
          </span>
          <button type="button" disabled={page >= meta.last_page} onClick={() => setPage(page + 1)} className="pager-link inline-flex h-10 items-center gap-1 rounded-full border border-santan-300 px-4 text-sm font-semibold hover:bg-santan-100 disabled:invisible dark:border-santan-700 dark:hover:bg-santan-800">
            {tc(t("Older"))}
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </nav>
      ) : null}
    </PanelSection>
  );
}
