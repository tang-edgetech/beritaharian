import type { MessageResponse } from "@cendol/api-client";
import { router } from "expo-router";
import { useState } from "react";
import { AuthScreen } from "@/components/auth";
import { useCaptcha } from "@/components/turnstile/use-captcha";
import { AppText, Button, FormMessage, TextField, TextLink } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { CAPTCHA_MISSING_MESSAGE } from "@/lib/captcha";

/** Step 1 of a new password: ask for a code by email. */
export default function ForgotPasswordScreen() {
  const [login, setLogin] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const captcha = useCaptcha("forgot_password");

  async function submit() {
    if (captcha.missing) {
      setMessage(CAPTCHA_MISSING_MESSAGE);
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await api.post<MessageResponse>("auth/password/forgot", { login, ...captcha.fields });
      router.replace({ pathname: "/reset-password", params: { login } });
    } catch (error) {
      setMessage(errorMessage(error));
      captcha.reset();
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthScreen
      title="Forgot your password?"
      lead="Type your email or phone. If you have an account, we'll email you a code to set a new password."
      footer={
        <AppText muted>
          Remembered it? <TextLink label="Sign in" onPress={() => router.back()} />
        </AppText>
      }
    >
      {message ? <FormMessage>{message}</FormMessage> : null}
      <TextField label="Email or phone" value={login} onChangeText={setLogin} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="username" onSubmitEditing={() => void submit()} />
      {captcha.widget}
      <Button label="Send me a code" busy={busy} onPress={() => void submit()} />
    </AuthScreen>
  );
}
