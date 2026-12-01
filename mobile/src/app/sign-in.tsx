import type { AuthResult } from "@cendol/api-client";
import { router } from "expo-router";
import { useState } from "react";
import { AuthScreen, deviceName } from "@/components/auth";
import { AppText, Button, FormMessage, TextField, TextLink } from "@/components/ui";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { continueAfter } from "@/lib/auth-flow";

/** Email (or phone) and password. The API may then ask for an email code or a two-step code. */
export default function SignInScreen() {
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setMessage(null);
    setErrors({});
    try {
      const result = await api.post<AuthResult>("auth/login", { login, password, device_name: deviceName() });
      continueAfter(result);
    } catch (error) {
      setErrors(fieldErrors(error));
      setMessage(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthScreen
      title="Sign in"
      lead="To report what's happening near you and follow what our team does with it."
      footer={
        <AppText muted>
          New here? <TextLink label="Create an account" onPress={() => router.replace("/register")} />
        </AppText>
      }
    >
      {message ? <FormMessage>{message}</FormMessage> : null}
      <TextField label="Email or phone" value={login} onChangeText={setLogin} autoCapitalize="none" autoCorrect={false} autoComplete="username" keyboardType="email-address" textContentType="username" error={errors.login} />
      <TextField label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" textContentType="password" error={errors.password} onSubmitEditing={() => void submit()} />
      <TextLink label="Forgot your password?" onPress={() => router.push("/forgot-password")} />
      <Button label="Sign in" busy={busy} onPress={() => void submit()} />
    </AuthScreen>
  );
}
