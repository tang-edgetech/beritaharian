import type { MessageResponse } from "@cendol/api-client";
import { router } from "expo-router";
import { useState } from "react";
import { AuthScreen } from "@/components/auth";
import { AppText, Button, FormMessage, TextField, TextLink } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";

/** Step 1 of a new password: ask for a code by email. */
export default function ForgotPasswordScreen() {
  const [login, setLogin] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setMessage(null);
    try {
      await api.post<MessageResponse>("auth/password/forgot", { login });
      router.replace({ pathname: "/reset-password", params: { login } });
    } catch (error) {
      setMessage(errorMessage(error));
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
      <Button label="Send me a code" busy={busy} onPress={() => void submit()} />
    </AuthScreen>
  );
}
