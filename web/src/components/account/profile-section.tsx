"use client";

import { errorMessage, Field, FormMessage, SubmitButton } from "@/components/account/auth-ui";
import { readerApi, requireReader, session, useReader } from "@/lib/auth";
import type { MeResponse, User } from "@cendol/api-client";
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
    <form className="profile-form flex flex-col gap-5 rounded-card border border-santan-200 bg-white p-5 sm:p-6 dark:border-santan-800 dark:bg-santan-900" onSubmit={save} noValidate>
      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}
      <div className="grid gap-5 md:grid-cols-2">
        <Field id="account-name" label={tc(t("Your name"))} value={name} onChange={(e) => setName(e.target.value)} />
        <Field id="account-email" label={tc(t("Email"))} value={user.email ?? ""} disabled hint={t("Ask us if you need to change it.")} />
      </div>
      <div className="profile-form-actions grid sm:justify-start">
        <SubmitButton busy={busy}>{tc(t("Save"))}</SubmitButton>
      </div>
    </form>
  );
}

/** The reader's own details, the first page of their account. */
export function ProfileSection() {
  const router = useRouter();
  const t = useT();
  const tc = useTitleCase();
  const reader = useReader();
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (requireReader(router, "/account")) return;
    readerApi
      .get<MeResponse>("auth/me")
      .then((r) => setUser(r.user))
      .catch((e) => {
        setError(errorMessage(e));
        requireReader(router, "/account");
      });
  }, [router]);

  return (
    <div className="profile-page flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="page-heading">{reader ? t("Hi, {name}", { name: reader.name.split(" ")[0] }) : tc(t("Your profile"))}</h1>
        <p className="page-lead">{t("Your details, as we keep them.")}</p>
      </header>
      {error ? <FormMessage>{error}</FormMessage> : null}
      {user ? <ProfileForm user={user} /> : !error ? <div className="h-64 animate-pulse rounded-card bg-santan-100 dark:bg-santan-900" aria-busy /> : null}
    </div>
  );
}
