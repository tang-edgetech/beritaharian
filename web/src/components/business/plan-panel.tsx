"use client";

import { errorMessage, FormMessage } from "@/components/account/auth-ui";
import { ConfirmDialog } from "@/components/site/confirm-dialog";
import { readerApi } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import type { OwnerPlanPage, Plan, PlanFeatureField, PlanFeatures, Subscription } from "@cendol/api-client";
import { Check, Minus, ReceiptText } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { buttonClass, PanelSection, PanelSkeleton, StatusPill, subscriptionTone, useOwnerData } from "./sales-bits";

type Pending = { kind: "choose"; plan: Plan } | { kind: "cancel"; subscription: Subscription } | { kind: "resume"; subscription: Subscription };

const INTERVAL = { month: "a month", year: "a year" } as const;

export function priceLine(plan: Pick<Plan, "is_free" | "price" | "interval">): string {
  return plan.is_free ? "Free" : `${plan.price} ${INTERVAL[plan.interval]}`;
}

/** One perk in plain words, e.g. "10 photos on the listing" or "10% off promotion slots". */
function perk(field: PlanFeatureField, features: PlanFeatures): { text: string; included: boolean } {
  const value = features[field.key];
  if (field.type === "boolean") return { text: field.label, included: value === true };
  const n = Number(value) || 0;
  if (field.key === "max_photos") return { text: `${n} photos on the listing`, included: true };
  if (field.key === "slot_discount_percent") return { text: n ? `${n}% off promotion slots` : "Discount on promotion slots", included: n > 0 };
  return { text: `${field.label}: ${n}`, included: n > 0 };
}

export function PerkList({ fields, features, className }: { fields: PlanFeatureField[]; features: PlanFeatures; className?: string }) {
  return (
    <ul className={`perk-list flex flex-col gap-1.5 text-sm ${className ?? ""}`}>
      {fields.map((field) => {
        const p = perk(field, features);
        return (
          <li key={field.key} className={`perk-item flex items-start gap-2 ${p.included ? "is-included" : "is-missing text-santan-500"}`}>
            {p.included ? <Check className="mt-0.5 size-4 shrink-0 text-pandan-700 dark:text-pandan-300" aria-hidden /> : <Minus className="mt-0.5 size-4 shrink-0" aria-hidden />}
            <span>
              {p.text}
              {p.included ? null : <span className="sr-only"> (not included)</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Plan tab: the current plan and its perks, any order waiting for payment, and the plans to choose from. */
export function PlanPanel({ placeId }: { placeId: string }) {
  const { data, error, loading, reload } = useOwnerData<OwnerPlanPage>(`me/businesses/${placeId}/plan`);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  async function confirm() {
    if (!pending) return;
    setBusy(true);
    try {
      const r =
        pending.kind === "choose"
          ? await readerApi.post<{ message: string }>(`me/businesses/${placeId}/plan`, { plan: pending.plan.slug })
          : await readerApi.post<{ message: string }>(`me/businesses/${placeId}/plan/${pending.subscription.id}/${pending.kind}`);
      setMessage({ tone: "success", text: r.message });
      reload();
    } catch (e) {
      setMessage({ tone: "error", text: errorMessage(e) });
    } finally {
      setBusy(false);
      setPending(null);
    }
  }

  if (loading) return <PanelSkeleton />;
  if (error || !data) return <FormMessage>{error ?? "We couldn't load your plan."}</FormMessage>;

  const live = data.subscription;
  const current = data.current_plan;
  const order = data.pending;
  const stopping = Boolean(live?.cancel_at_period_end);
  const history = data.history.filter((s) => s.id !== live?.id);

  return (
    <div className="plan-panel flex flex-col gap-8">
      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}

      {order ? (
        <div className="plan-order-banner flex flex-col gap-3 rounded-card border border-marigold-300 bg-marigold-50 p-4 dark:border-gula-700 dark:bg-gula-900" role="status">
          <div className="flex flex-col gap-1">
            <p className="font-bold text-gula-900 dark:text-coconut">
              Your {order.plan?.name ?? "new"} plan is waiting for payment
            </p>
            <p className="text-sm text-santan-700 dark:text-santan-200">
              {order.invoice ? `Invoice ${order.invoice.number} for ${order.invoice.balance}${order.invoice.due_date ? `, due ${formatDate(order.invoice.due_date)}` : ""}. ` : ""}
              The plan starts as soon as we confirm your payment.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {order.invoice ? (
              <Link href={`/business/${placeId}/invoices/${encodeURIComponent(order.invoice.number)}`} className={buttonClass.primary}>
                <ReceiptText className="size-4" aria-hidden />
                Pay invoice
              </Link>
            ) : null}
            <button type="button" onClick={() => setPending({ kind: "cancel", subscription: order })} className={buttonClass.quiet}>
              Cancel order
            </button>
          </div>
        </div>
      ) : null}

      <PanelSection name="plan-current" scope={placeId} title="Your plan">
        <div className="plan-current-card flex flex-col gap-4 rounded-card border border-santan-200 bg-white p-4 sm:p-5 dark:border-santan-800 dark:bg-santan-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-col">
              <span className="font-display text-2xl font-black text-gula-900 dark:text-coconut">{current?.name ?? "Free"}</span>
              <span className="text-sm text-santan-600 dark:text-santan-300">{live ? `${live.price} ${INTERVAL[live.interval]}` : current ? priceLine(current) : "Free"}</span>
            </div>
            {live ? <StatusPill tone={subscriptionTone(live.status, stopping)}>{live.status_label}</StatusPill> : null}
          </div>
          {current ? <PerkList fields={data.features} features={current.features} /> : null}
          {current ? (
            <p className="plan-photos-used text-sm text-santan-600 dark:text-santan-300">
              Photos: {data.photos_used} of {current.features.max_photos} used.{" "}
              <Link href={`/business/${placeId}/photos`} className="font-semibold text-pandan-700 underline underline-offset-4 dark:text-pandan-300">
                Manage photos
              </Link>
            </p>
          ) : null}

          {live ? (
            <div className="plan-period flex flex-col gap-3 border-t border-santan-200 pt-3 text-sm dark:border-santan-800">
              {live.status === "past_due" ? (
                <p className="text-red-800 dark:text-red-200">
                  The renewal invoice hasn&apos;t been paid yet.{" "}
                  {live.invoice ? (
                    <Link href={`/business/${placeId}/invoices/${encodeURIComponent(live.invoice.number)}`} className="font-bold underline underline-offset-4">
                      Pay invoice {live.invoice.number}
                    </Link>
                  ) : null}
                </p>
              ) : stopping ? (
                <p>
                  Stops on <strong>{formatDate(live.current_period_end)}</strong>. You keep the perks until then, and the listing moves to the free plan after that.
                </p>
              ) : (
                <p>
                  Paid until <strong>{formatDate(live.current_period_end)}</strong>. We&apos;ll email the renewal invoice before then; the plan carries on once it&apos;s paid.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {stopping ? (
                  <button type="button" onClick={() => setPending({ kind: "resume", subscription: live })} className={buttonClass.primary}>
                    Keep my plan
                  </button>
                ) : live.status === "active" ? (
                  <button type="button" onClick={() => setPending({ kind: "cancel", subscription: live })} className={buttonClass.quiet}>
                    Cancel plan at the end of the period
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </PanelSection>

      <PanelSection name="plan-choices" scope={placeId} title="Plans" lead="Every plan keeps your listing, reviews and map pin. Paid plans never move you up in reviews or rankings.">
        <ul className="plan-cards grid gap-3 sm:grid-cols-2">
          {data.plans.map((plan) => {
            const isCurrent = current?.slug === plan.slug;
            const isOrdered = order?.plan?.slug === plan.slug;
            return (
              <li key={plan.slug} className={`plan-card flex flex-col gap-3 rounded-card border p-4 ${isCurrent ? "is-current border-pandan-500 bg-pandan-50 dark:bg-pandan-950" : "border-santan-200 bg-white dark:border-santan-800 dark:bg-santan-900"}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-col">
                    <h3 className="font-display text-xl font-black text-gula-900 dark:text-coconut">{plan.name}</h3>
                    <span className="text-sm font-semibold">{priceLine(plan)}</span>
                  </div>
                  {isCurrent ? <StatusPill tone="good">Your plan</StatusPill> : isOrdered ? <StatusPill tone="wait">Ordered</StatusPill> : null}
                </div>
                {plan.description ? <p className="text-sm text-santan-600 dark:text-santan-300">{plan.description}</p> : null}
                <PerkList fields={data.features} features={plan.features} className="flex-1" />
                {isCurrent || isOrdered ? null : plan.is_free ? (
                  <p className="text-xs text-santan-500">To go back to the free plan, cancel your plan above. It stops at the end of the period you paid for.</p>
                ) : (
                  <button type="button" onClick={() => setPending({ kind: "choose", plan })} disabled={Boolean(order)} className={`${buttonClass.primary} self-start`} title={order ? "Pay or cancel the order waiting above first" : undefined}>
                    Choose {plan.name}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {order ? <p className="text-xs text-santan-500">You have an order waiting for payment. Pay or cancel it before choosing another plan.</p> : null}
      </PanelSection>

      {history.length ? (
        <PanelSection name="plan-history" scope={placeId} title="Earlier plans">
          <ul className="plan-history-list flex flex-col divide-y divide-santan-200 rounded-card border border-santan-200 bg-white dark:divide-santan-800 dark:border-santan-800 dark:bg-santan-900">
            {history.map((s) => (
              <li key={s.id} className="plan-history-item flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                <span className="flex flex-col">
                  <span className="font-bold">{s.plan?.name ?? "Plan"}</span>
                  <span className="text-santan-500">
                    {s.current_period_start ? `${formatDate(s.current_period_start)} to ${formatDate(s.current_period_end)}` : `Ordered ${formatDate(s.created_at)}`}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <StatusPill tone={subscriptionTone(s.status, s.cancel_at_period_end)}>{s.status_label}</StatusPill>
                  {s.invoice ? (
                    <Link href={`/business/${placeId}/invoices/${encodeURIComponent(s.invoice.number)}`} className="font-semibold text-pandan-700 underline underline-offset-4 dark:text-pandan-300">
                      {s.invoice.number}
                    </Link>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        </PanelSection>
      ) : null}

      <ConfirmDialog
        open={pending?.kind === "choose"}
        title={pending?.kind === "choose" ? `Choose the ${pending.plan.name} plan?` : ""}
        confirmLabel="Yes, send the invoice"
        danger={false}
        busy={busy}
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      >
        {pending?.kind === "choose" ? (
          <>
            <p>
              We&apos;ll email you an invoice for <strong>{priceLine(pending.plan)}</strong>. Pay it by bank transfer and upload the slip here.
            </p>
            <p>The plan starts as soon as we confirm your payment. Until then nothing changes.</p>
            {live && !current?.is_free ? <p>Once paid, it replaces your {current?.name} plan straight away. There&apos;s no refund for the unused part of the current plan.</p> : null}
          </>
        ) : null}
      </ConfirmDialog>

      <ConfirmDialog
        open={pending?.kind === "cancel"}
        title={pending?.kind === "cancel" && pending.subscription.status === "pending" ? "Cancel this order?" : "Cancel your plan?"}
        confirmLabel={pending?.kind === "cancel" && pending.subscription.status === "pending" ? "Cancel order" : "Cancel plan"}
        cancelLabel="Keep it"
        busy={busy}
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      >
        {pending?.kind === "cancel" ? (
          pending.subscription.status === "pending" ? (
            <p>The order and its invoice are cancelled. Don&apos;t pay the invoice after this. You can order again any time.</p>
          ) : (
            <p>
              Your plan stops on <strong>{formatDate(pending.subscription.current_period_end)}</strong> and you keep its perks until then. After that the listing moves to the free plan. You can change your mind before that date.
            </p>
          )
        ) : null}
      </ConfirmDialog>

      <ConfirmDialog open={pending?.kind === "resume"} title="Keep your plan?" confirmLabel="Keep my plan" danger={false} busy={busy} onConfirm={confirm} onCancel={() => setPending(null)}>
        <p>Your plan carries on. We&apos;ll email the renewal invoice before the period ends.</p>
      </ConfirmDialog>
    </div>
  );
}
