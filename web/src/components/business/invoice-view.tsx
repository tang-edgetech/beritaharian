"use client";

import { errorMessage, Field, fieldErrors, FormMessage, SubmitButton } from "@/components/account/auth-ui";
import { SelectField } from "@/components/places/form-bits";
import { readerApi, requireReader } from "@/lib/auth";
import { fileSize } from "@/lib/alert-links";
import { formatDate } from "@/lib/format";
import type { BusinessFull, OwnerInvoiceDetail, PayOption } from "@cendol/api-client";
import { ArrowLeft, FileText, Paperclip, X } from "lucide-react";
import Link from "@/components/site/link";
import { useLang, useT, useTitleCase } from "@/i18n/client";
import { useParams, useRouter } from "@/i18n/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { CopyButton, DownloadButton, invoiceTone, PanelSkeleton, StatusPill } from "./sales-bits";
import { PayOnline, paymentOutcome } from "./pay-online";
import { useSearchParams } from "next/navigation";

/** /business/{id}/invoices/{number}: one invoice with its lines, payments, how to pay and the bank-slip upload. Linked from emails. */
export function InvoiceView() {
  const { id, number: rawNumber } = useParams<{ id: string; number: string }>();
  const number = decodeURIComponent(rawNumber);
  const router = useRouter();
  const t = useT();
  const tc = useTitleCase();
  const lang = useLang();
  const [place, setPlace] = useState<BusinessFull | null>(null);
  const [state, setState] = useState<{ key: string; invoice: OwnerInvoiceDetail | null; error: string | null } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // back from Billplz or PayPal with ?payment=paid|failed|cancelled
  const outcome = paymentOutcome(useSearchParams()?.get("payment") ?? null);
  const key = `${id}:${number}`;

  useEffect(() => {
    if (requireReader(router, `/my-business/${id}/invoices/${encodeURIComponent(number)}`)) return;
    let live = true;
    readerApi
      .get<{ data: BusinessFull }>(`me/businesses/${id}`)
      .then((r) => live && setPlace(r.data))
      .catch(() => undefined);
    readerApi
      .get<{ data: OwnerInvoiceDetail }>(`me/businesses/${id}/invoices/${encodeURIComponent(number)}`)
      .then((r) => live && setState({ key, invoice: r.data, error: null }))
      .catch((e) => live && setState({ key, invoice: null, error: errorMessage(e) }));
    return () => {
      live = false;
    };
  }, [router, id, number, key]);

  const current = state?.key === key ? state : null;
  const invoice = current?.invoice ?? null;
  const base = `me/businesses/${id}`;

  return (
    <div className="invoice-page site-container flex flex-col gap-5 py-6">
      <Link href={`/my-business/${id}/invoices`} className="back-link inline-flex items-center gap-1 self-start text-sm font-semibold text-santan-600 hover:underline dark:text-santan-300">
        <ArrowLeft className="size-4" aria-hidden />
        {place ? t("Invoices for {name}", { name: place.name }) : tc(t("All invoices"))}
      </Link>
      {!current ? <PanelSkeleton /> : null}
      {current?.error ? <FormMessage>{current.error}</FormMessage> : null}

      {invoice ? (
        <>
          <header className="invoice-header flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="page-heading">{tc(t("Invoice {number}", { number: invoice.number }))}</h1>
              <StatusPill tone={invoiceTone(invoice)}>{invoice.is_overdue ? t("Overdue · {status}", { status: invoice.status_label }) : invoice.status_label}</StatusPill>
            </div>
            <p className="text-sm text-santan-600 dark:text-santan-300">
              {t("Issued {date}", { date: formatDate(invoice.issue_date, lang) })}
              {invoice.due_date && invoice.balance_sen > 0 ? ` · ${t("due {date}", { date: formatDate(invoice.due_date, lang) })}` : ""}
              {invoice.reference ? ` · ${invoice.reference}` : ""}
            </p>
            <div>
              <DownloadButton path={`${base}/invoices/${encodeURIComponent(invoice.number)}/pdf`} filename={`${invoice.number}.pdf`}>
                {tc(t("Download PDF"))}
              </DownloadButton>
            </div>
          </header>

          {notice ? <FormMessage tone="success">{notice}</FormMessage> : null}
          {outcome && !notice ? <FormMessage tone={outcome.tone}>{t(outcome.key)}</FormMessage> : null}

          <section className="invoice-lines flex flex-col gap-3 rounded-card border border-santan-200 bg-white p-4 sm:p-5 dark:border-santan-800 dark:bg-santan-900" aria-label={t("What this invoice is for")}>
            <ul className="flex flex-col divide-y divide-santan-200 dark:divide-santan-800">
              {invoice.lines.map((line, i) => (
                <li key={i} className="invoice-line flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-2 text-sm">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-semibold break-words">{line.description}</span>
                    <span className="text-santan-500">
                      {line.quantity} {line.unit ?? ""} × {line.unit_price}
                      {line.discount ? ` · ${t("less {amount}", { amount: line.discount })}` : ""}
                    </span>
                  </span>
                  <span className="font-semibold tabular-nums">{line.amount}</span>
                </li>
              ))}
            </ul>
            <dl className="invoice-totals ml-auto grid w-full max-w-xs grid-cols-[1fr_auto] gap-x-4 gap-y-1 border-t border-santan-200 pt-3 text-sm dark:border-santan-800">
              <dt>{tc(t("Subtotal"))}</dt>
              <dd className="text-right tabular-nums">{invoice.subtotal}</dd>
              {invoice.discount ? (
                <>
                  <dt>{tc(t("Discount"))}</dt>
                  <dd className="text-right tabular-nums">−{invoice.discount}</dd>
                </>
              ) : null}
              {invoice.tax ? (
                <>
                  <dt>{tc(t("Tax"))}</dt>
                  <dd className="text-right tabular-nums">{invoice.tax}</dd>
                </>
              ) : null}
              <dt className="font-bold">{tc(t("Total"))}</dt>
              <dd className="text-right font-bold tabular-nums">{invoice.total}</dd>
              <dt>{tc(t("Paid"))}</dt>
              <dd className="text-right tabular-nums">{invoice.paid}</dd>
              <dt className="font-bold">{tc(t("Left to pay"))}</dt>
              <dd className={`text-right font-bold tabular-nums ${invoice.is_overdue ? "text-red-700 dark:text-red-300" : ""}`}>{invoice.balance}</dd>
            </dl>
          </section>

          {invoice.payments.length ? (
            <section className="invoice-payments flex flex-col gap-3" aria-labelledby={`invoice-payments-${invoice.number}-title`}>
              <h2 id={`invoice-payments-${invoice.number}-title`} className="font-display text-lg font-black">
                {tc(t("Payments"))}
              </h2>
              <ul className="flex flex-col gap-2">
                {invoice.payments.map((p) => (
                  <li key={p.id} className={`invoice-payment is-${p.status} flex flex-col gap-2 rounded-card border border-santan-200 bg-white p-4 text-sm dark:border-santan-800 dark:bg-santan-900`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex flex-col">
                        <span className="font-bold tabular-nums">{p.amount}</span>
                        <span className="text-santan-500">
                          {t("Paid {date}", { date: formatDate(p.paid_on, lang) })}
                          {p.reference ? ` · ${t("ref {reference}", { reference: p.reference })}` : ""}
                        </span>
                      </span>
                      <StatusPill tone={p.status === "confirmed" ? "good" : p.status === "pending" ? "wait" : "bad"}>{p.status_label}</StatusPill>
                    </div>
                    {p.status === "pending" ? <p className="text-santan-600 dark:text-santan-300">{t("We're checking your slip, usually within one working day.")}</p> : null}
                    {p.status === "rejected" ? (
                      <p className="rounded-xl bg-red-50 px-3 py-2 text-red-800 dark:bg-red-950 dark:text-red-200">
                        {p.rejected_reason
                          ? t("We couldn't match this payment: {reason} Please check and send the slip again.", { reason: p.rejected_reason })
                          : t("We couldn't match this payment. Please check and send the slip again.")}
                      </p>
                    ) : null}
                    {p.status === "confirmed" && p.receipt_number ? (
                      <div>
                        <DownloadButton small path={`${base}/receipts/${p.id}/pdf`} filename={`${p.receipt_number}.pdf`}>
                          {tc(t("Receipt {number}", { number: p.receipt_number }))}
                        </DownloadButton>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {invoice.can_pay ? (
            <>
              {invoice.pay_online?.length ? (
                <PayOnline options={invoice.pay_online} amount={invoice.balance} path={`${base}/invoices/${encodeURIComponent(invoice.number)}/checkout`} scope={invoice.number} />
              ) : null}
              <HowToPay options={invoice.pay_options} scope={invoice.number} afterOnline={Boolean(invoice.pay_online?.length)} />
              <SlipForm
                key={invoice.balance}
                invoice={invoice}
                path={`${base}/invoices/${encodeURIComponent(invoice.number)}/payments`}
                onSent={(next, message) => {
                  setState({ key, invoice: next, error: null });
                  setNotice(message);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              />
            </>
          ) : invoice.balance_sen > 0 && invoice.payments.some((p) => p.status === "pending") ? (
            <p className="rounded-card bg-marigold-50 p-4 text-sm dark:bg-gula-900">{t("We're checking the slip you sent. You can send another once that one is checked.")}</p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function HowToPay({ options, scope, afterOnline = false }: { options: PayOption[]; scope: string; afterOnline?: boolean }) {
  const t = useT();
  const tc = useTitleCase();
  if (!options.length) return null;
  return (
    <section className="how-to-pay flex flex-col gap-3" aria-labelledby={`how-to-pay-${scope}-title`}>
      <h2 id={`how-to-pay-${scope}-title`} className="font-display text-lg font-black">
        {afterOnline ? tc(t("Or pay by bank transfer")) : tc(t("How to pay"))}
      </h2>
      {options.map((o) => (
        <div key={o.driver} className="pay-option flex flex-col gap-3 rounded-card border border-pandan-300 bg-pandan-50 p-4 text-sm dark:border-pandan-800 dark:bg-pandan-950">
          <p className="font-bold">{o.label}</p>
          <dl className="pay-option-details grid gap-2 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-x-6">
            {o.bank ? <PayRow label={tc(t("Bank"))} value={o.bank} /> : null}
            {o.account_name ? <PayRow label={tc(t("Account name"))} value={o.account_name} copy /> : null}
            {o.account_no ? <PayRow label={tc(t("Account number"))} value={o.account_no} copy /> : null}
            <PayRow label={tc(t("Reference to quote"))} value={o.reference} copy />
            <PayRow label={tc(t("Amount"))} value={o.amount} />
          </dl>
          {o.needs_slip ? <p className="text-santan-700 dark:text-santan-200">{t("After paying, upload the bank slip below so we can match it.")}</p> : null}
        </div>
      ))}
    </section>
  );
}

function PayRow({ label, value, copy = false }: { label: string; value: string; copy?: boolean }) {
  const t = useT();
  return (
    <>
      <dt className="text-santan-600 dark:text-santan-300">{label}</dt>
      <dd className="flex min-w-0 items-center gap-1 font-semibold">
        <span className="break-all">{value}</span>
        {copy ? <CopyButton value={value} label={t("Copy {what}", { what: label.toLowerCase() })} /> : null}
      </dd>
    </>
  );
}

const SLIP_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "heic", "pdf"];
const SLIP_MAX_MB = 8;

function SlipForm({ invoice, path, onSent }: { invoice: OwnerInvoiceDetail; path: string; onSent: (invoice: OwnerInvoiceDetail, message: string) => void }) {
  const t = useT();
  const tc = useTitleCase();
  const today = todayLocal(0);
  const earliest = todayLocal(-60);
  const [slip, setSlip] = useState<File | null>(null);
  const [amount, setAmount] = useState((invoice.balance_sen / 100).toFixed(2));
  const [paidOn, setPaidOn] = useState(today);
  const [reference, setReference] = useState("");
  const [method, setMethod] = useState<"bank_transfer" | "duitnow">("bank_transfer");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ids = `slip-${invoice.number}`;

  function pick(file: File | undefined) {
    if (!file) return;
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!SLIP_EXTENSIONS.includes(ext)) {
      setErrors((e) => ({ ...e, slip: t("“{name}” isn't a photo or PDF. Please use a JPG, PNG, WebP, HEIC or PDF.", { name: file.name }) }));
      return;
    }
    if (file.size > SLIP_MAX_MB * 1024 * 1024) {
      setErrors((e) => ({ ...e, slip: t("“{name}” is {size}. The slip can be up to {max} MB.", { name: file.name, size: fileSize(file.size), max: SLIP_MAX_MB }) }));
      return;
    }
    setErrors((e) => ({ ...e, slip: "" }));
    setSlip(file);
  }

  function check(): boolean {
    const next: Record<string, string> = {};
    const value = Number(amount);
    if (!slip) next.slip = t("Please add a photo or PDF of your bank slip.");
    if (!amount || Number.isNaN(value) || value <= 0) next.amount = t("Please enter the amount you paid.");
    else if (Math.round(value * 100) > invoice.balance_sen) next.amount = t("That's more than the {balance} left to pay. Please check the amount.", { balance: invoice.balance });
    if (!paidOn) next.paid_on = t("Please enter the day you paid.");
    else if (paidOn > today) next.paid_on = t("The payment date can't be in the future.");
    else if (paidOn < earliest) next.paid_on = t("That's more than 60 days ago. Please contact us about older payments.");
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!check() || !slip) return;
    setBusy(true);
    try {
      const r = await readerApi.upload<{ message: string; data: OwnerInvoiceDetail }>(path, { slip, amount, paid_on: paidOn, reference: reference.trim() || null, method });
      onSent(r.data, r.message);
    } catch (e) {
      setErrors(fieldErrors(e));
      setFormError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="slip-upload flex flex-col gap-3" aria-labelledby={`${ids}-title`}>
      <h2 id={`${ids}-title`} className="font-display text-lg font-black">
        {tc(t("Upload bank slip"))}
      </h2>
      <form className="slip-form flex flex-col gap-5 rounded-card border border-santan-200 bg-white p-4 sm:p-5 dark:border-santan-800 dark:bg-santan-900" onSubmit={submit} noValidate>
        {formError ? <FormMessage>{formError}</FormMessage> : null}

        <div className="slip-file flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-gula-900 dark:text-coconut">{tc(t("Bank slip"))}</span>
          {slip ? (
            <div className="slip-file-chosen flex items-center gap-2 rounded-xl border border-santan-200 bg-santan-50 px-3 py-2 text-sm dark:border-santan-800 dark:bg-santan-950">
              <FileText className="size-4 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 truncate font-semibold" title={slip.name}>
                {slip.name}
              </span>
              <span className="shrink-0 text-santan-500">{fileSize(slip.size)}</span>
              <button type="button" onClick={() => setSlip(null)} className="inline-flex size-8 shrink-0 items-center justify-center rounded-full hover:bg-santan-200 dark:hover:bg-santan-800" aria-label={t("Remove {name}", { name: slip.name })} title={t("Remove this file")}>
                <X className="size-4" aria-hidden />
              </button>
            </div>
          ) : (
            // the input sits inside its label (no id): Next keeps hidden copies of visited pages
            <label className="slip-file-button inline-flex h-10 cursor-pointer items-center gap-2 self-start rounded-full border border-santan-300 px-4 text-sm font-bold focus-within:ring-2 focus-within:ring-pandan-400 hover:bg-santan-100 dark:border-santan-700 dark:hover:bg-santan-800">
              <Paperclip className="size-4" aria-hidden />
              {tc(t("Choose photo or PDF"))}
              <input
                type="file"
                accept={["image/*", "application/pdf", ...SLIP_EXTENSIONS.map((e) => `.${e}`)].join(",")}
                className="sr-only"
                onChange={(e) => {
                  pick(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          )}
          {errors.slip ? (
            <p className="text-sm text-red-700 dark:text-red-400" role="alert">
              {errors.slip}
            </p>
          ) : (
            <p className="text-xs text-santan-500">{t("A screenshot or photo of the transfer, or the bank's PDF. Up to {max} MB.", { max: SLIP_MAX_MB })}</p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id={`${ids}-amount`} label={tc(t("Amount paid (RM)"))} type="number" inputMode="decimal" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} error={errors.amount} hint={t("{balance} left to pay.", { balance: invoice.balance })} required />
          <Field id={`${ids}-paid-on`} label={tc(t("Date paid"))} type="date" min={earliest} max={today} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} error={errors.paid_on} required />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField id={`${ids}-method`} label={tc(t("Paid by"))} value={method} onChange={(e) => setMethod(e.target.value as "bank_transfer" | "duitnow")} error={errors.method}>
            <option value="bank_transfer">{tc(t("Bank transfer"))}</option>
            <option value="duitnow">DuitNow</option>
          </SelectField>
          <Field id={`${ids}-reference`} label={tc(t("Bank reference (optional)"))} value={reference} onChange={(e) => setReference(e.target.value)} maxLength={120} error={errors.reference} hint={t("The transaction number on your slip, if there is one.")} />
        </div>

        <div>
          <SubmitButton busy={busy}>{tc(t("Send slip"))}</SubmitButton>
        </div>
      </form>
    </section>
  );
}

/** "2026-11-26" in the reader's own calendar (the date they see on their bank slip). */
function todayLocal(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
