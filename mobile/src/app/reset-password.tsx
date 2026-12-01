import type { MessageResponse } from "@cendol/api-client";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { AuthScreen } from "@/components/auth";
import { Button, FormMessage, TextField } from "@/components/ui";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { useT } from "@/i18n";

/** Step 2 of a new password: the code from the email and the new password. */
export default function ResetPasswordScreen() {
  const t = useT();
  const params = useLocalSearchParams<{ login?: string }>();
  const [values, setValues] = useState({ login: params.login ?? "", code: "", password: "", password_confirmation: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof values, value: string) => setValues((v) => ({ ...v, [key]: value }));

  async function submit() {
    if (values.password !== values.password_confirmation) {
      setErrors({ password_confirmation: t("The two passwords don't match.") });
      return;
    }
    setBusy(true);
    setMessage(null);
    setErrors({});
    try {
      const result = await api.post<MessageResponse>("auth/password/reset", values);
      setMessage({ tone: "success", text: result.message });
    } catch (error) {
      setErrors(fieldErrors(error));
      setMessage({ tone: "error", text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  if (message?.tone === "success") {
    return (
      <AuthScreen title={t("Password changed")}>
        <FormMessage tone="success">{message.text}</FormMessage>
        <Button label={t("Go to sign in")} onPress={() => router.replace("/sign-in")} />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen title={t("Set a new password")} lead={t("Type the code we emailed you and choose a new password.")}>
      {message ? <FormMessage>{message.text}</FormMessage> : null}
      <TextField label={t("Email or phone")} value={values.login} onChangeText={(v) => set("login", v)} autoCapitalize="none" autoCorrect={false} error={errors.login} />
      <TextField label={t("Code from the email")} value={values.code} onChangeText={(v) => set("code", v.replace(/\D/g, ""))} keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" error={errors.code} />
      <TextField label={t("New password")} value={values.password} onChangeText={(v) => set("password", v)} secureTextEntry autoComplete="new-password" error={errors.password} hint={t("At least 10 characters.")} />
      <TextField label={t("Type it again")} value={values.password_confirmation} onChangeText={(v) => set("password_confirmation", v)} secureTextEntry autoComplete="new-password" error={errors.password_confirmation} />
      <Button label={t("Set new password")} busy={busy} onPress={() => void submit()} />
    </AuthScreen>
  );
}
