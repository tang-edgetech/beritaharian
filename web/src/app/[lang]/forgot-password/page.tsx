"use client";

import { AuthCard, errorMessage, Field, FormMessage, SubmitButton, TextLink } from "@/components/account/auth-ui";
import { CAPTCHA_MISSING_MESSAGE, useCaptcha } from "@/components/site/turnstile";
import { readerApi } from "@/lib/auth";
import type { MessageResponse } from "@cendol/api-client";
import { useRouter } from "@/i18n/navigation";
import { useT, useTitleCase } from "@/i18n/client";
import { useState, type FormEvent } from "react";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const t = useT();
  const tc = useTitleCase();
  const [login, setLogin] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const captcha = useCaptcha("forgot_password");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (captcha.missing) {
      setMessage(t(CAPTCHA_MISSING_MESSAGE));
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await readerApi.post<MessageResponse>("auth/password/forgot", { login, ...captcha.fields });
      router.push(`/reset-password?login=${encodeURIComponent(login)}`);
    } catch (error) {
      setMessage(errorMessage(error));
      captcha.reset();
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard
      title={tc(t("Forgot your password?"))}
      lead={t("Type your email or phone. If you have an account, we'll email you a code to set a new password.")}
      footer={
        <>
          {t("Remembered it?")} <TextLink href="/login">{t("Sign in")}</TextLink>
        </>
      }
    >
      <form className="forgot-form flex flex-col gap-4" onSubmit={submit} noValidate>
        {message ? <FormMessage>{message}</FormMessage> : null}
        <Field id="forgot-login" label={tc(t("Email or phone"))} autoComplete="username" value={login} onChange={(e) => setLogin(e.target.value)} />
        {captcha.widget}
        <SubmitButton busy={busy}>{tc(t("Send me a code"))}</SubmitButton>
      </form>
    </AuthCard>
  );
}
