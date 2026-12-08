"use client";

import { CheckoutStatusBadge } from "@/components/billing/online-payment-listing";
import { MoneyText } from "@/components/billing/money-text";
import { useConfirm } from "@/components/confirm-dialog";
import { FormField } from "@/components/form-field";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatMoney } from "@/lib/billing";
import { formatDateTime } from "@/lib/format";
import { notify } from "@/lib/notify";
import { RESOLUTION_CHOICES, useOnlineCheckout } from "@/lib/online-payments";
import type { CheckoutResolution, OnlineCheckout } from "@cendol/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { CircleCheck, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

function useRefresh(checkout: OnlineCheckout) {
  const queryClient = useQueryClient();
  return async () => {
    await queryClient.invalidateQueries({ queryKey: ["online-checkout", checkout.id] });
    await queryClient.invalidateQueries({ queryKey: ["listing"] });
    await queryClient.invalidateQueries({ queryKey: ["sales-summary"] });
  };
}

function RecheckButton({ checkout }: { checkout: OnlineCheckout }) {
  const refresh = useRefresh(checkout);
  const [busy, setBusy] = useState(false);

  async function recheck() {
    setBusy(true);
    try {
      notify.success((await api.post<{ message: string }>(`admin/billing/online-payments/${checkout.id}/recheck`)).message);
      await refresh();
    } catch (err) {
      notify.error(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button variant="outline" onClick={recheck} disabled={busy}>
      <RefreshCw className={busy ? "animate-spin" : undefined} />
      Check Again with {checkout.gateway_label}
    </Button>
  );
}

/** Settle money that arrived but couldn't be applied to its invoice. */
function ResolvePanel({ checkout }: { checkout: OnlineCheckout }) {
  const confirm = useConfirm();
  const refresh = useRefresh(checkout);
  const [outcome, setOutcome] = useState<CheckoutResolution>("applied");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<{ invoice?: string; note?: string }>({});
  const [busy, setBusy] = useState(false);
  const amount = formatMoney(checkout.paid_sen ?? checkout.amount_sen);

  async function submit() {
    const found: typeof errors = {};
    if (outcome === "applied" && !invoiceNumber.trim()) found.invoice = "Enter the number of an open invoice for the same customer.";
    if (outcome !== "applied" && !note.trim()) found.note = "Please say what was done with the money.";
    setErrors(found);
    if (Object.keys(found).length) return;

    const ok = await confirm(
      outcome === "applied"
        ? {
            title: `Apply ${amount} to ${invoiceNumber.trim()}?`,
            description: "The payment is recorded on that invoice with its receipt number. This can't be undone.",
            confirmLabel: "Apply Payment",
          }
        : {
            title: "Mark as Resolved?",
            description: "Nothing is recorded in the books. Your note is kept with this payment.",
            confirmLabel: "Mark Resolved",
          },
    );
    if (!ok) return;

    setBusy(true);
    try {
      const body = { outcome, invoice_number: outcome === "applied" ? invoiceNumber.trim() : undefined, note: note.trim() || undefined };
      notify.success((await api.post<{ message: string }>(`admin/billing/online-payments/${checkout.id}/resolve`, body)).message);
      await refresh();
    } catch (err) {
      notify.error(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="online-payment-resolve panel-card flex flex-col gap-4">
      <div>
        <h2 className="panel-card-title">Settle This Payment</h2>
        <p className="panel-card-description">
          {amount} reached {checkout.gateway_label} but wasn&apos;t recorded. {checkout.note ? `Reason: ${checkout.note}` : null}
        </p>
      </div>
      <fieldset className="online-payment-outcomes grid gap-2">
        <legend className="sr-only">What happened to the money</legend>
        {RESOLUTION_CHOICES.map((choice) => (
          <label
            key={choice.value}
            className={[
              "online-payment-outcome flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm transition-colors",
              outcome === choice.value ? "is-selected border-primary bg-primary/5" : "hover:bg-muted/50",
            ].join(" ")}
          >
            <input type="radio" name="outcome" value={choice.value} checked={outcome === choice.value} onChange={() => setOutcome(choice.value)} className="mt-1 accent-primary" />
            <span className="flex flex-col">
              <span className="font-medium">{choice.label}</span>
              <span className="text-muted-foreground">{choice.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {outcome === "applied" ? (
        <FormField id="resolve-invoice" label="Invoice Number" error={errors.invoice} hint={checkout.invoice?.customer ? `Must be for ${checkout.invoice.customer.name}.` : undefined}>
          <Input id="resolve-invoice" value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} placeholder="e.g. INV-2026-000123" />
        </FormField>
      ) : null}
      <FormField id="resolve-note" label={outcome === "applied" ? "Note (Optional)" : "Note"} error={errors.note}>
        <Textarea id="resolve-note" rows={2} maxLength={255} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Refunded in Billplz on 8 Dec, ref RF-1234" />
      </FormField>
      <Button onClick={submit} disabled={busy} className="self-start">
        <CircleCheck />
        {outcome === "applied" ? "Apply Payment" : "Mark Resolved"}
      </Button>
    </section>
  );
}

export function OnlinePaymentDetail({ id }: { id: string }) {
  const { can } = useAuth();
  const query = useOnlineCheckout(id);
  const c = query.data;

  return (
    <>
      <PageHeader
        back="/billing/online/all"
        backLabel="Online Payments"
        title={c ? `${c.method_label} · ${formatMoney(c.paid_sen ?? c.amount_sen)}` : <Skeleton className="h-8 w-56" />}
        description={c ? <CheckoutStatusBadge checkout={c} /> : null}
        actions={c?.can_recheck && can("billing.manage") ? <RecheckButton checkout={c} /> : null}
      />
      {query.isPending ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : query.isError ? (
        <p className="panel-card">{query.error.message}</p>
      ) : c ? (
        <div className="online-payment-detail grid gap-4 lg:grid-cols-2">
          <section className="panel-card flex flex-col gap-3">
            <h2 className="panel-card-title">Online Payment</h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              <dt className="text-muted-foreground">Asked For</dt>
              <dd>
                <MoneyText sen={c.amount_sen} className="font-heading text-lg font-bold" />
              </dd>
              {c.paid_sen !== null && c.paid_sen !== c.amount_sen ? (
                <>
                  <dt className="text-muted-foreground">Gateway Took</dt>
                  <dd>
                    <MoneyText sen={c.paid_sen} />
                  </dd>
                </>
              ) : null}
              <dt className="text-muted-foreground">Method</dt>
              <dd>
                {c.method_label} through {c.gateway_label}
                {c.option_code ? <span className="text-muted-foreground"> ({c.option_code})</span> : null}
              </dd>
              <dt className="text-muted-foreground">Invoice</dt>
              <dd>
                {c.invoice ? (
                  <Link href={`/billing/invoices/${c.invoice.id}/details`} className="font-medium underline-offset-4 hover:underline">
                    {c.invoice.number}
                  </Link>
                ) : (
                  "—"
                )}
                {c.invoice?.status === "void" ? <span className="text-muted-foreground"> (voided)</span> : null}
              </dd>
              <dt className="text-muted-foreground">Customer</dt>
              <dd>{c.invoice?.customer?.name ?? "—"}</dd>
              <dt className="text-muted-foreground">Paid By</dt>
              <dd className="break-words">{c.payer ? `${c.payer.name} (${c.payer.email})` : "—"}</dd>
              <dt className="text-muted-foreground">Started</dt>
              <dd>{formatDateTime(c.created_at)}</dd>
              {c.paid_at ? (
                <>
                  <dt className="text-muted-foreground">Paid</dt>
                  <dd>{formatDateTime(c.paid_at)}</dd>
                </>
              ) : null}
              <dt className="text-muted-foreground">Gateway Reference</dt>
              <dd className="font-mono text-xs break-all">{c.gateway_ref ?? "—"}</dd>
              {c.gateway_txn ? (
                <>
                  <dt className="text-muted-foreground">Transaction</dt>
                  <dd className="font-mono text-xs break-all">{c.gateway_txn}</dd>
                </>
              ) : null}
              {c.checked_at ? (
                <>
                  <dt className="text-muted-foreground">Last Checked</dt>
                  <dd>{formatDateTime(c.checked_at)}</dd>
                </>
              ) : null}
              {c.note && c.status !== "review" ? (
                <>
                  <dt className="text-muted-foreground">Note</dt>
                  <dd className="whitespace-pre-line">{c.note}</dd>
                </>
              ) : null}
            </dl>
          </section>

          {c.payment ? (
            <section className="panel-card flex flex-col gap-3">
              <h2 className="panel-card-title">Recorded Payment</h2>
              <p className="text-sm text-muted-foreground">
                {c.resolution === "applied" ? `Moved by ${c.resolved_by ?? "staff"} to invoice ${c.payment.invoice_number}.` : "Recorded automatically when the gateway confirmed the money."}
              </p>
              <Link href={`/billing/payments/${c.payment.id}`} className="font-medium underline-offset-4 hover:underline">
                {c.payment.receipt_number ?? "Open the payment"}
              </Link>
            </section>
          ) : null}

          {c.status === "resolved" && c.resolution !== "applied" ? (
            <section className="panel-card flex flex-col gap-2 text-sm">
              <h2 className="panel-card-title">{c.resolution_label}</h2>
              <p>{c.note}</p>
              <p className="text-muted-foreground">
                {c.resolved_by ?? "Staff"}, {formatDateTime(c.resolved_at)}
              </p>
            </section>
          ) : null}

          {c.status === "review" && can("billing.approve") ? <ResolvePanel checkout={c} /> : null}
          {c.status === "review" && !can("billing.approve") ? (
            <p className="panel-card text-sm text-muted-foreground">Waiting for someone with approval rights to settle this payment. {c.note}</p>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
