"use client";

import { errorMessage, FormMessage } from "@/components/account/auth-ui";
import Link from "@/components/site/link";
import { useLang, useT, useTitleCase } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import { readerApi } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import type { SiteLayoutRequest, SiteLayoutRequestStatus } from "@cendol/api-client";
import { Loader2, Receipt, Send } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { buttonClass, StatusPill, type Tone } from "../sales-bits";

const STATUS: Record<SiteLayoutRequestStatus, { label: string; tone: Tone; line: string }> = {
  new: { label: msg("Waiting for a quote"), tone: "wait", line: msg("We’ve got your request and will reply with a quote, usually within two working days.") },
  quoted: { label: msg("Quote sent"), tone: "wait", line: msg("Your quote is in the Invoices tab. We start building once it’s paid.") },
  paid: { label: msg("Being built"), tone: "good", line: msg("Thanks for paying. We’re building your layout and will let you know when it’s live.") },
  done: { label: msg("Done"), tone: "good", line: msg("Your custom layout is done.") },
  declined: { label: msg("Declined"), tone: "bad", line: msg("We couldn’t take this one on.") },
};

/** Website › Overview: ask for a custom layout beyond the templates, and follow the request through quote, payment and build. */
export function LayoutRequestBox({ placeId, priceFrom, request, onChanged }: { placeId: string; priceFrom: string; request: SiteLayoutRequest | null; onChanged: () => void }) {
  const t = useT();
  const tc = useTitleCase();
  const lang = useLang();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const isOpen = request && ["new", "quoted", "paid"].includes(request.status);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const r = await readerApi.post<{ message: string }>(`me/businesses/${placeId}/site/layout-request`, { message: text });
      setMessage({ tone: "success", text: r.message });
      setOpen(false);
      setText("");
      onChanged();
    } catch (error) {
      setMessage({ tone: "error", text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="layout-request flex flex-col gap-3 text-sm">
      <p className="text-santan-600 dark:text-santan-300">{t("Need a layout beyond our templates? Custom designs start from {price}. Ask us for a quote.", { price: priceFrom })}</p>
      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}

      {request ? (
        <div className="flex flex-col gap-2 rounded-xl border border-santan-200 p-4 dark:border-santan-800">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill tone={STATUS[request.status].tone}>{tc(t(STATUS[request.status].label))}</StatusPill>
            {request.quote ? <span className="font-bold tabular-nums">{request.quote}</span> : null}
            <span className="text-santan-500">{t("Asked {date}", { date: formatDate(request.created_at, lang) })}</span>
          </div>
          <p>{t(STATUS[request.status].line)}</p>
          {request.staff_note ? <p className="rounded-lg bg-santan-100 px-3 py-2 dark:bg-santan-900">{t("Note from our team: {note}", { note: request.staff_note })}</p> : null}
          {request.status === "quoted" && request.invoice ? (
            <Link href={`/my-business/${placeId}/invoices`} className={`${buttonClass.primary} self-start`}>
              <Receipt className="size-4" aria-hidden />
              {tc(t("Pay the quote"))}
            </Link>
          ) : null}
        </div>
      ) : null}

      {isOpen ? null : open ? (
        <form onSubmit={submit} className="flex flex-col gap-2">
          <label htmlFor={id} className="font-bold">
            {tc(t("What would you like?"))}
          </label>
          <textarea
            id={id}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            maxLength={2000}
            required
            minLength={20}
            placeholder={t("For example: a page for our wedding packages with a price table and a big photo gallery.")}
            className="rounded-xl border border-santan-300 bg-white px-3 py-2 dark:border-santan-700 dark:bg-santan-950"
          />
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={buttonClass.primary} disabled={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
              {tc(t("Send request"))}
            </button>
            <button type="button" className={buttonClass.secondary} onClick={() => setOpen(false)} disabled={busy}>
              {tc(t("Cancel"))}
            </button>
          </div>
        </form>
      ) : (
        <button type="button" className={`${buttonClass.secondary} self-start`} onClick={() => setOpen(true)}>
          {tc(t("Ask for a quote"))}
        </button>
      )}
    </div>
  );
}
