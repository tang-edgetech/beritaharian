import type { AuthResult } from "@cendol/api-client";
import { router } from "expo-router";
import { useState } from "react";
import { AuthScreen } from "@/components/auth";
import { Button, EmptyState, FormMessage, Screen, TextField } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { continueAfter } from "@/lib/auth-flow";
import { useSession } from "@/lib/session";

/** The authenticator-app code (or a recovery code) for readers who turned on two-step sign-in. */
export default function TwoFactorScreen() {
  const { pending } = useSession();
  const [useRecovery, setUseRecovery] = useState(false);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!pending || pending.status !== "two_factor_required") {
    return (
      <Screen>
        <EmptyState icon="key-outline" title="Nothing to confirm right now" message="Please sign in again." action={<Button label="Go to sign in" onPress={() => router.replace("/sign-in")} />} />
      </Screen>
    );
  }

  async function submit() {
    setBusy(true);
    setMessage(null);
    try {
      const result = await api.post<AuthResult>("auth/two-factor/challenge", useRecovery ? { recovery_code: code } : { code });
      continueAfter(result);
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthScreen title="Two-step sign-in" lead={useRecovery ? "Type one of the recovery codes you saved." : "Open your authenticator app and type the 6-digit code."}>
      {message ? <FormMessage>{message}</FormMessage> : null}
      <TextField
        label={useRecovery ? "Recovery code" : "Code"}
        value={code}
        onChangeText={(v) => setCode(v.trim())}
        autoCapitalize="none"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        keyboardType={useRecovery ? "default" : "number-pad"}
        onSubmitEditing={() => void submit()}
      />
      <Button label="Continue" busy={busy} onPress={() => void submit()} />
      <Button
        tone="ghost"
        label={useRecovery ? "Use the app code instead" : "Lost your phone? Use a recovery code"}
        onPress={() => {
          setUseRecovery((v) => !v);
          setCode("");
        }}
      />
    </AuthScreen>
  );
}
