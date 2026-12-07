"use client";

import { AuthCard, errorMessage, Field, FormMessage, SubmitButton } from "@/components/account/auth-ui";
import { readerApi, session, useReader } from "@/lib/auth";
import type { MeResponse, User } from "@cendol/api-client";
import { ChevronRight, LogOut, ShieldCheck, Siren, Star, Store } from "lucide-react";
import Link from "@/components/site/link";
import { useRouter } from "@/i18n/navigation";
import { useT, useTitleCase } from "@/i18n/client";
import { useEffect, useState, type FormEvent } from "react";

function ProfileForm({ user }: { user: User }) {
  const t = useT();
  const tc = useTitleCase();
  const [name, setName] = useState(user.name);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const result = await readerApi.put<{ message: string; user: User }>("account/profile", { name });
      session.signIn(session.token() ?? "", result.user);
      setMessage({ tone: "success", text: result.message });
    } catch (error) {
      setMessage({ tone: "error", text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="profile-form flex flex-col gap-4" onSubmit={save} noValidate>
      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}
      <Field id="account-name" label={tc(t("Your name"))} value={name} onChange={(e) => setName(e.target.value)} />
      <Field id="account-email" label={tc(t("Email"))} value={user.email ?? ""} disabled hint={t("Ask us if you need to change it.")} />
      <SubmitButton busy={busy}>{tc(t("Save"))}</SubmitButton>
    </form>
  );
}

export default function AccountPage() {
  const router = useRouter();
  const t = useT();
  const tc = useTitleCase();
  const reader = useReader();
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  useEffect(() => {
    if (!session.token()) {
      router.replace("/login");
      return;
    }
    readerApi
      .get<MeResponse>("auth/me")
      .then((r) => setUser(r.user))
      .catch((e) => {
        setError(errorMessage(e));
        if (!session.token()) router.replace("/login");
      });
  }, [router]);

  async function signOut() {
    try {
      await readerApi.post("auth/logout");
    } catch {
      /* signed out on this device either way */
    }
    session.clear();
    router.push("/");
  }

  return (
    <AuthCard title={reader ? t("Hi, {name}", { name: reader.name.split(" ")[0] }) : tc(t("Your account"))} lead={t("Your details, your reviews, your reports and the places you manage.")}>
      {error ? <FormMessage>{error}</FormMessage> : null}
      {user ? <ProfileForm user={user} /> : !error ? <div className="h-40 animate-pulse rounded-xl bg-santan-100 dark:bg-santan-800" aria-hidden /> : null}
      <nav className="account-links flex flex-col gap-2 border-t border-santan-200 pt-4 dark:border-santan-800" aria-label={t("More in your account")}>
        <Link href="/account/reviews" className="account-link-row inline-flex min-h-11 py-2 items-center justify-between rounded-xl bg-santan-100 px-4 font-semibold hover:bg-santan-200 dark:bg-santan-800 dark:hover:bg-santan-700">
          <span className="inline-flex items-center gap-2"><Star className="size-4" aria-hidden />{tc(t("Your reviews"))}</span>
          <ChevronRight className="size-4" aria-hidden />
        </Link>
        <Link href="/account/reports" className="account-link-row inline-flex min-h-11 py-2 items-center justify-between rounded-xl bg-santan-100 px-4 font-semibold hover:bg-santan-200 dark:bg-santan-800 dark:hover:bg-santan-700">
          <span className="inline-flex items-center gap-2"><Siren className="size-4" aria-hidden />{tc(t("Your reports"))}</span>
          <ChevronRight className="size-4" aria-hidden />
        </Link>
        <Link href="/my-business" className="account-link-row inline-flex min-h-11 py-2 items-center justify-between rounded-xl bg-santan-100 px-4 font-semibold hover:bg-santan-200 dark:bg-santan-800 dark:hover:bg-santan-700">
          <span className="inline-flex items-center gap-2"><Store className="size-4" aria-hidden />{tc(t("Places you manage"))}</span>
          <ChevronRight className="size-4" aria-hidden />
        </Link>
        <Link href="/account/privacy" className="account-link-row inline-flex min-h-11 py-2 items-center justify-between rounded-xl bg-santan-100 px-4 font-semibold hover:bg-santan-200 dark:bg-santan-800 dark:hover:bg-santan-700">
          <span className="inline-flex items-center gap-2"><ShieldCheck className="size-4" aria-hidden />{tc(t("Privacy and your data"))}</span>
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </nav>
      <div className="account-sign-out flex flex-col gap-2 border-t border-santan-200 pt-4 dark:border-santan-800">
        {confirmSignOut ? (
          <div className="flex flex-col gap-3 rounded-xl bg-santan-100 p-4 dark:bg-santan-800" role="alertdialog" aria-labelledby="sign-out-question">
            <p id="sign-out-question" className="font-semibold">
              {t("Sign out on this device?")}
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={signOut} className="h-10 rounded-full bg-gula-900 px-4 text-sm font-bold text-coconut dark:bg-marigold-400 dark:text-gula-900">
                {tc(t("Yes, sign out"))}
              </button>
              <button type="button" onClick={() => setConfirmSignOut(false)} className="h-10 rounded-full border border-santan-300 px-4 text-sm font-semibold dark:border-santan-600">
                {tc(t("Stay signed in"))}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmSignOut(true)} className="inline-flex items-center gap-2 self-start text-sm font-semibold text-red-700 hover:underline dark:text-red-400">
            <LogOut className="size-4" aria-hidden />
            {tc(t("Sign out"))}
          </button>
        )}
      </div>
    </AuthCard>
  );
}
