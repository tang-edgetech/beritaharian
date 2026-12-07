"use client";

import { errorMessage, Field, fieldErrors, FormMessage, Sentence } from "@/components/account/auth-ui";
import { ConfirmDialog } from "@/components/site/confirm-dialog";
import { setFlash } from "@/components/site/flash-message";
import { readerApi, session, useRequireReader } from "@/lib/auth";
import { downloadAsReader } from "@/lib/downloads";
import type { CloseAccountInput, MessageResponse } from "@cendol/api-client";
import { ArrowLeft, Download, Loader2, UserX } from "lucide-react";
import Link from "@/components/site/link";
import { useRouter } from "@/i18n/navigation";
import { useT, useTitleCase } from "@/i18n/client";
import { useState } from "react";

/** Account › Privacy: a copy of your data, and closing your account (PDPA). */
export default function AccountPrivacyPage() {
  const ready = useRequireReader("/account/privacy");
  const t = useT();
  const tc = useTitleCase();

  return (
    <div className="account-privacy-page site-container flex flex-col gap-5 py-6">
      <Link href="/account" className="back-link inline-flex items-center gap-1 self-start text-sm font-semibold text-santan-600 hover:underline dark:text-santan-300">
        <ArrowLeft className="size-4" aria-hidden />
        {tc(t("Your account"))}
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="page-heading">{tc(t("Privacy and your data"))}</h1>
        <p className="page-lead">
          <Sentence
            text={t("Get a copy of what we hold about you, or close your account. Read our {link} for the full details.")}
            parts={{
              link: (
                <Link href="/privacy" className="font-semibold text-pandan-700 underline underline-offset-4 dark:text-pandan-300">
                  {t("privacy notice")}
                </Link>
              ),
            }}
          />
        </p>
      </header>
      {ready ? (
        <>
          <DownloadSection />
          <CloseSection />
        </>
      ) : (
        <div className="h-72 animate-pulse rounded-card bg-santan-100 dark:bg-santan-900" aria-busy />
      )}
    </div>
  );
}

const sectionClass = "flex flex-col gap-3 rounded-card border border-santan-200 bg-white p-5 sm:p-6 dark:border-santan-800 dark:bg-santan-900";

function DownloadSection() {
  const t = useT();
  const tc = useTitleCase();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  async function download() {
    setBusy(true);
    setMessage(null);
    try {
      await downloadAsReader("account/export", "cendol-satay-my-data.json");
      setMessage({ tone: "success", text: t("Your file is downloading. It's a JSON file you can open in any text editor.") });
    } catch (error) {
      setMessage({ tone: "error", text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`privacy-download ${sectionClass}`} aria-labelledby="privacy-download-title">
      <h2 id="privacy-download-title" className="font-display text-xl font-black text-gula-900 dark:text-coconut">
        {tc(t("Download a copy of my data"))}
      </h2>
      <p className="text-sm text-santan-600 dark:text-santan-300">
        {t("One file with your account details, profile, reviews, reports and the messages our team sent you, place claims, recent sign-ins and the devices you use.")}
      </p>
      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}
      <button
        type="button"
        onClick={download}
        disabled={busy}
        className="privacy-download-button inline-flex h-11 items-center gap-2 self-start rounded-full bg-gula-900 px-5 font-bold text-coconut hover:bg-gula-800 disabled:opacity-60 dark:bg-marigold-400 dark:text-gula-900 dark:hover:bg-marigold-300"
      >
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />}
        {tc(t("Download my data"))}
      </button>
    </section>
  );
}

function CloseSection() {
  const router = useRouter();
  const t = useT();
  const tc = useTitleCase();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function cancel() {
    setOpen(false);
    setPassword("");
    setPasswordError(undefined);
  }

  async function close() {
    if (!password) {
      setPasswordError(t("Please type your password to confirm."));
      return;
    }
    setBusy(true);
    setPasswordError(undefined);
    try {
      const result = await readerApi.delete<MessageResponse>("account", { password } satisfies CloseAccountInput);
      session.clear();
      setFlash(result.message);
      router.push("/");
    } catch (error) {
      const field = fieldErrors(error).password;
      if (field) {
        setPasswordError(field);
      } else {
        cancel();
        setMessage(errorMessage(error));
      }
      setBusy(false);
    }
  }

  return (
    <section className={`privacy-close ${sectionClass}`} aria-labelledby="privacy-close-title">
      <h2 id="privacy-close-title" className="font-display text-xl font-black text-gula-900 dark:text-coconut">
        {tc(t("Close my account"))}
      </h2>
      <p className="text-sm text-santan-600 dark:text-santan-300">{t("This is for good. You may want to download your data first. When you close your account:")}</p>
      <ul className="privacy-close-list flex list-disc flex-col gap-1.5 pl-5 text-sm text-santan-700 dark:text-santan-200">
        <li>{t("Your name, email, phone, password and two-step sign-in are wiped, and you can't sign in again.")}</li>
        <li>{t("Your reviews come off the site, and the places' ratings are worked out again without them.")}</li>
        <li>{t("Reports our team hasn't started on are withdrawn and their files deleted.")}</li>
        <li>{t("Reports our team is already working on stay with them (and with the police, if they were handed over) until our normal clean-up, but no longer show who sent them.")}</li>
        <li>{t("Place claims still waiting are dropped with their documents, and your phones and sign-ins are removed.")}</li>
      </ul>
      <p className="text-sm text-santan-600 dark:text-santan-300">{t("If you manage a place on Cendol Satay, or you work for us, please contact us instead.")}</p>
      {message ? <FormMessage>{message}</FormMessage> : null}
      <button
        type="button"
        onClick={() => {
          setMessage(null);
          setOpen(true);
        }}
        className="privacy-close-button inline-flex h-11 items-center gap-2 self-start rounded-full border border-red-300 px-5 font-bold text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
      >
        <UserX className="size-4" aria-hidden />
        {tc(t("Close my account"))}
      </button>

      <ConfirmDialog open={open} title={t("Close your account for good?")} confirmLabel={tc(t("Close my account"))} cancelLabel={t("Keep my account")} busy={busy} onConfirm={close} onCancel={cancel}>
        <p>{t("This can't be undone. Type your password to confirm it's you.")}</p>
        <Field
          id="close-account-password"
          label={tc(t("Your password"))}
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (!busy) void close();
            }
          }}
          error={passwordError}
        />
      </ConfirmDialog>
    </section>
  );
}
