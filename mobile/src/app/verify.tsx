import type { AuthResult, MessageResponse } from "@cendol/api-client";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { AuthScreen } from "@/components/auth";
import { AppText, Button, EmptyState, FormMessage, Screen, TextField, TextLink } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { continueAfter } from "@/lib/auth-flow";
import { useT } from "@/i18n";
import { useSession } from "@/lib/session";
import { fonts } from "@/lib/theme";

/** The 6-digit code from the email (after registering, or signing in before the email was confirmed). */
export default function VerifyScreen() {
  const t = useT();
  const { pending } = useSession();
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  if (!pending || pending.status !== "verification_required") {
    return (
      <Screen>
        <EmptyState icon="mail-outline" title={t("Nothing to confirm right now")} message={t("Please sign in again to get a new code.")} action={<Button label={t("Go to sign in")} onPress={() => router.replace("/sign-in")} />} />
      </Screen>
    );
  }

  async function submit() {
    setBusy(true);
    setMessage(null);
    try {
      const result = await api.post<AuthResult>("auth/verification/verify", { code });
      continueAfter(result);
    } catch (error) {
      setMessage({ tone: "error", text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    try {
      const result = await api.post<MessageResponse>("auth/verification/send");
      setMessage({ tone: "success", text: result.message });
      setWait(60);
    } catch (error) {
      setMessage({ tone: "error", text: errorMessage(error) });
    }
  }

  return (
    <AuthScreen
      title={t("Check your email")}
      lead={pending.destination ? t("We sent a 6-digit code to {destination}. It works for 10 minutes.", { destination: pending.destination }) : t("We sent a 6-digit code to your email. It works for 10 minutes.")}
      footer={
        <AppText muted>
          {t("Wrong email?")} <TextLink label={t("Start again")} onPress={() => router.replace("/register")} />
        </AppText>
      }
    >
      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}
      <TextField
        label={t("Code")}
        value={code}
        onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={6}
        style={{ textAlign: "center", fontFamily: fonts.displayBlack, fontSize: 26, letterSpacing: 10 }}
        onSubmitEditing={() => void submit()}
      />
      <Button label={t("Confirm")} busy={busy} onPress={() => void submit()} />
      <Button tone="ghost" label={wait > 0 ? t("You can ask for a new code in {seconds}s", { seconds: wait }) : t("Send me a new code")} disabled={wait > 0} onPress={() => void resend()} />
    </AuthScreen>
  );
}
