"use client";

import { AuthCard, errorMessage, FormMessage, TextLink } from "@/components/account/auth-ui";
import { useT, useTitleCase } from "@/i18n/client";
import { useRouter } from "@/i18n/navigation";
import { msg } from "@/i18n/translate";
import { nextStepAfter, readerApi, saveSignUpLanguage } from "@/lib/auth";
import type { AuthResult } from "@cendol/api-client";
import { LoaderCircle } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/** What went wrong at Google, Facebook or Apple, in words a reader can act on. */
const PROBLEMS: Record<string, string> = {
  cancelled: msg("Sign-in was cancelled. You can try again or use your email and password."),
  expired: msg("That sign-in took too long or was started in another browser. Please try again."),
  no_email: msg("We need an email address to make your account, and none was shared. Please allow email access, or sign up with your email."),
  unconfirmed_email: msg("An account already uses this email. Sign in with your password first; then this sign-in can be linked."),
  inactive: msg("This account is not active. Please contact us if you think this is a mistake."),
  failed: msg("We couldn't finish signing you in. Please try again in a minute."),
};

/** The page Google, Facebook or Apple send the reader back to: swaps the one-time code for a sign-in, then moves on. */
export function SocialReturn() {
  const t = useT();
  const tc = useTitleCase();
  const router = useRouter();
  const params = useSearchParams();
  const code = params.get("code");
  const problem = params.get("error");
  const [message, setMessage] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    // the code works once: don't send it twice (React may run effects twice while developing)
    if (!code || started.current) return;
    started.current = true;
    readerApi
      .post<AuthResult>("auth/social/exchange", { code, device_name: "Website" })
      .then((result) => {
        const next = nextStepAfter(result);
        saveSignUpLanguage(result);
        router.replace(next);
      })
      .catch((error) => setMessage(errorMessage(error)));
  }, [code, router]);

  const shown = message ?? (problem ? t(PROBLEMS[problem] ?? PROBLEMS.failed) : code ? null : t(PROBLEMS.failed));

  return (
    <AuthCard title={tc(t("Signing you in"))} footer={<TextLink href="/login">{tc(t("Back to sign in"))}</TextLink>}>
      {shown ? (
        <FormMessage>{shown}</FormMessage>
      ) : (
        <p className="flex items-center gap-2 text-sm text-santan-600 dark:text-santan-300" role="status">
          <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden />
          {t("Just a moment…")}
        </p>
      )}
    </AuthCard>
  );
}
