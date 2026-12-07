"use client";

import { errorMessage, FormMessage, SubmitButton } from "@/components/account/auth-ui";
import { SelectField } from "@/components/places/form-bits";
import { useT, useTitleCase } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import { readerApi } from "@/lib/auth";
import type { OnlinePayOption } from "@cendol/api-client";
import { CreditCard, Landmark, QrCode, ShieldCheck, Wallet, type LucideIcon } from "lucide-react";
import { useState, type FormEvent } from "react";

const ICONS: Record<OnlinePayOption["key"], LucideIcon> = {
  fpx: Landmark,
  card: CreditCard,
  duitnow_qr: QrCode,
  ewallet: Wallet,
  paypal: Wallet,
};

/**
 * "Pay online": pick FPX (and the bank), card, DuitNow QR, an e-wallet or PayPal, then go to the gateway to pay
 * the whole balance. The gateway sends the payer back to this invoice with ?payment=paid|failed|cancelled.
 */
export function PayOnline({ options, amount, path, scope }: { options: OnlinePayOption[]; amount: string; path: string; scope: string }) {
  const t = useT();
  const tc = useTitleCase();
  const [method, setMethod] = useState<OnlinePayOption["key"]>(options[0].key);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const selected = options.find((o) => o.key === method) ?? options[0];
  const choice = choices[selected.key] ?? "";
  const ids = `pay-online-${scope}`;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (selected.choices && !choice) {
      setError(selected.key === "fpx" ? t("Please choose your bank.") : t("Please choose your e-wallet."));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await readerApi.post<{ redirect_url: string }>(path, { method: selected.key, choice: choice || null });
      window.location.assign(result.redirect_url); // stays "busy" while the gateway page loads
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <section className="pay-online flex flex-col gap-3" aria-labelledby={`${ids}-title`}>
      <h2 id={`${ids}-title`} className="font-display text-lg font-black">
        {tc(t("Pay online"))}
      </h2>
      <form className="pay-online-form flex flex-col gap-4 rounded-card border border-santan-200 bg-white p-4 sm:p-5 dark:border-santan-800 dark:bg-santan-900" onSubmit={submit} noValidate>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold">{t("How would you like to pay?")}</legend>
          <div className="pay-online-methods grid gap-2 sm:grid-cols-2">
            {options.map((option) => {
              const Icon = ICONS[option.key];
              const checked = option.key === selected.key;
              return (
                <label
                  key={option.key}
                  className={`pay-online-method flex cursor-pointer items-center gap-3 rounded-xl border-2 px-3 py-3 text-sm font-semibold transition-colors ${
                    checked
                      ? "is-selected border-pandan-600 bg-pandan-50 dark:border-pandan-400 dark:bg-pandan-950"
                      : "border-santan-200 hover:border-santan-400 dark:border-santan-700 dark:hover:border-santan-500"
                  }`}
                >
                  <input
                    type="radio"
                    name={`${ids}-method`}
                    value={option.key}
                    checked={checked}
                    onChange={() => {
                      setMethod(option.key);
                      setError(null);
                    }}
                    className="sr-only"
                  />
                  <Icon className="size-5 shrink-0 text-pandan-700 dark:text-pandan-300" aria-hidden />
                  {option.label}
                </label>
              );
            })}
          </div>
        </fieldset>

        {selected.choices ? (
          <SelectField
            id={`${ids}-choice`}
            label={selected.choice_label ?? tc(t("Choose one"))}
            value={choice}
            onChange={(e) => {
              setChoices((c) => ({ ...c, [selected.key]: e.target.value }));
              setError(null);
            }}
          >
            <option value="">{t("Choose…")}</option>
            {selected.choices.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </SelectField>
        ) : null}

        {error ? <FormMessage>{error}</FormMessage> : null}

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="pay-online-secure flex items-start gap-2 text-xs text-santan-600 dark:text-santan-300">
            <ShieldCheck className="size-4 shrink-0" aria-hidden />
            {selected.gateway === "paypal"
              ? t("You'll pay on PayPal's secure page, then come back here.")
              : t("You'll pay on Billplz's secure page or your bank's, then come back here.")}
          </p>
          <SubmitButton busy={busy}>{tc(t("Pay {amount}", { amount }))}</SubmitButton>
        </div>
      </form>
    </section>
  );
}

/** The message shown when a payer comes back from the gateway (?payment=…). */
export function paymentOutcome(outcome: string | null): { tone: "success" | "error"; key: string } | null {
  switch (outcome) {
    case "paid":
      return { tone: "success", key: msg("Thank you. Your payment went through, and your receipt is below.") };
    case "review":
      return { tone: "success", key: msg("We received your payment and will apply it to this invoice shortly.") };
    case "pending":
      return { tone: "success", key: msg("We're waiting for your bank to confirm the payment. Refresh this page in a minute.") };
    case "failed":
      return { tone: "error", key: msg("The payment didn't go through, and no money was taken. Please try again or choose another way to pay.") };
    case "cancelled":
      return { tone: "error", key: msg("You cancelled the payment. Nothing was charged.") };
    default:
      return null;
  }
}
