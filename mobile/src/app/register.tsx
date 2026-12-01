import type { AuthResult } from "@cendol/api-client";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { AuthScreen, deviceName } from "@/components/auth";
import { useCaptcha } from "@/components/turnstile/use-captcha";
import { AppText, Button, FilterChip, FormMessage, SwitchRow, TextField, TextLink } from "@/components/ui";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { continueAfter } from "@/lib/auth-flow";
import { useT } from "@/i18n";
import { CAPTCHA_MISSING_MESSAGE } from "@/lib/captcha";
import { siteLink } from "@/lib/config";
import { openLink } from "@/lib/links";
import { space } from "@/lib/theme";

/** Create an account. The API emails a 6-digit code to confirm it. Same fields as the website. */
export default function RegisterScreen() {
  const t = useT();
  const [values, setValues] = useState({ name: "", email: "", phone: "", user_type: "local", password: "", password_confirmation: "", accept_terms: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const captcha = useCaptcha("register");
  const set = (key: keyof typeof values, value: string | boolean) => setValues((v) => ({ ...v, [key]: value }));
  const privacy = siteLink("/privacy");
  const terms = siteLink("/terms");

  async function submit() {
    const local: Record<string, string> = {};
    if (values.password !== values.password_confirmation) local.password_confirmation = t("The two passwords don't match.");
    if (!values.accept_terms) local.accept_terms = t("Please agree before creating your account.");
    if (Object.keys(local).length) {
      setErrors(local);
      return;
    }
    if (captcha.missing) {
      setMessage(t(CAPTCHA_MISSING_MESSAGE));
      return;
    }
    setBusy(true);
    setMessage(null);
    setErrors({});
    try {
      const result = await api.post<AuthResult>("auth/register", { ...values, phone: values.phone || null, device_name: deviceName(), ...captcha.fields });
      continueAfter(result);
    } catch (error) {
      setErrors(fieldErrors(error));
      setMessage(errorMessage(error));
      captcha.reset();
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthScreen
      title={t("Create your account")}
      lead={t("We send a 6-digit code to your email to confirm it's really you.")}
      footer={
        <AppText muted>
          {t("Already have an account?")} <TextLink label={t("Sign in")} onPress={() => router.replace("/sign-in")} />
        </AppText>
      }
    >
      {message ? <FormMessage>{message}</FormMessage> : null}
      <TextField label={t("Your name")} value={values.name} onChangeText={(v) => set("name", v)} autoComplete="name" error={errors.name} />
      <TextField label={t("Email")} value={values.email} onChangeText={(v) => set("email", v)} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" error={errors.email} />
      <TextField label={t("Phone (optional)")} value={values.phone} onChangeText={(v) => set("phone", v)} keyboardType="phone-pad" autoComplete="tel" error={errors.phone} hint={t("Malaysian numbers like 012-345 6789.")} />
      <View style={{ gap: space.sm }}>
        <AppText variant="label">{t("Do you live in Melaka?")}</AppText>
        <View style={{ flexDirection: "row", gap: space.sm, flexWrap: "wrap" }}>
          <FilterChip label={t("Yes, I live here")} active={values.user_type === "local"} onPress={() => set("user_type", "local")} />
          <FilterChip label={t("No, I'm visiting")} active={values.user_type === "tourist"} onPress={() => set("user_type", "tourist")} />
        </View>
      </View>
      <TextField label={t("Password")} value={values.password} onChangeText={(v) => set("password", v)} secureTextEntry autoComplete="new-password" textContentType="newPassword" error={errors.password} hint={t("At least 10 characters. A short sentence is easy to remember.")} />
      <TextField label={t("Type the password again")} value={values.password_confirmation} onChangeText={(v) => set("password_confirmation", v)} secureTextEntry autoComplete="new-password" error={errors.password_confirmation} />
      <SwitchRow label={t("I agree to the terms of use and how Cendol Satay uses my details, as explained in the privacy notice.")} value={values.accept_terms} onChange={(v) => set("accept_terms", v)} error={errors.accept_terms} />
      {terms ? <TextLink label={t("Read the terms of use")} onPress={() => void openLink(terms)} /> : null}
      {privacy ? <TextLink label={t("Read the privacy notice")} onPress={() => void openLink(privacy)} /> : null}
      {captcha.widget}
      <Button label={t("Create account")} busy={busy} onPress={() => void submit()} />
    </AuthScreen>
  );
}
