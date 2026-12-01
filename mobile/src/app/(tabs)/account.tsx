import type { MeResponse, User } from "@cendol/api-client";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { AppText, Button, Card, FormMessage, LinkRow, Loading, Screen, TextField } from "@/components/ui";
import { PolicyLinks } from "@/components/policy-links";
import { LANGUAGE_NAMES, useLanguage, useT, type LanguageChoice } from "@/i18n";
import { api, errorMessage } from "@/lib/api";
import { confirmAction } from "@/lib/dialogs";
import { session, useSession } from "@/lib/session";
import { space } from "@/lib/theme";

/** Account: sign in or out, your name, your reports and notification switches. */
export default function AccountScreen() {
  const { token, user: reader } = useSession();
  const t = useT();

  if (!token) {
    return (
      <Screen>
        <Card>
          <AppText variant="heading" accessibilityRole="header">
            {t("Sign in to Cendol Satay")}
          </AppText>
          <AppText muted>{t("To report what's happening near you and follow what our team does with it.")}</AppText>
          <Button label={t("Sign in")} onPress={() => router.push("/sign-in")} />
          <Button label={t("Create an account")} tone="secondary" onPress={() => router.push("/register")} />
        </Card>
        <LinkRow icon="notifications-outline" label={t("Notifications")} detail={t("Breaking news and report updates")} onPress={() => router.push("/notifications")} />
        <LanguageRow />
        <PolicyLinks />
      </Screen>
    );
  }

  return <SignedIn firstName={reader?.name.split(" ")[0] ?? null} />;
}

function SignedIn({ firstName }: { firstName: string | null }) {
  const t = useT();
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      api
        .get<MeResponse>("auth/me", undefined, controller.signal)
        .then((r) => {
          setUser(r.user);
          setError(null);
        })
        .catch((e) => {
          if (!controller.signal.aborted) setError(errorMessage(e));
        });
      return () => controller.abort();
    }, []),
  );

  async function signOut() {
    const yes = await confirmAction({ title: t("Sign out on this phone?"), message: t("You can sign in again any time."), confirmLabel: t("Yes, sign out"), cancelLabel: t("Stay signed in"), destructive: true });
    if (!yes) return;
    try {
      await api.post("auth/logout");
    } catch {
      /* signed out on this phone either way */
    }
    session.clear();
  }

  return (
    <Screen>
      <AppText variant="title" accessibilityRole="header">
        {firstName ? t("Hi, {name}", { name: firstName }) : t("Your account")}
      </AppText>
      {error ? <FormMessage>{error}</FormMessage> : null}
      {user ? <ProfileForm key={user.id} user={user} /> : !error ? <Loading /> : null}
      <View style={styles.links}>
        <LinkRow icon="megaphone-outline" label={t("Your reports")} detail={t("What you sent and what our team said")} onPress={() => router.push("/my-reports")} />
        <LinkRow icon="notifications-outline" label={t("Notifications")} detail={t("Breaking news and report updates")} onPress={() => router.push("/notifications")} />
        <LinkRow icon="shield-checkmark-outline" label={t("Privacy and your data")} detail={t("Download your data or delete your account")} onPress={() => router.push("/account-privacy")} />
        <LanguageRow />
      </View>
      <Button label={t("Sign out")} icon="log-out-outline" tone="danger" onPress={() => void signOut()} />
      <PolicyLinks />
    </Screen>
  );
}

function ProfileForm({ user }: { user: User }) {
  const t = useT();
  const [name, setName] = useState(user.name);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setMessage(null);
    try {
      const result = await api.put<{ message: string; user: User }>("account/profile", { name });
      session.updateUser(result.user);
      setMessage({ tone: "success", text: result.message });
    } catch (e) {
      setMessage({ tone: "error", text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}
      <TextField label={t("Your name")} value={name} onChangeText={setName} autoComplete="name" />
      <TextField label={t("Email")} value={user.email ?? ""} editable={false} hint={t("Ask us if you need to change it.")} />
      <Button label={t("Save")} busy={busy} onPress={() => void save()} />
    </Card>
  );
}

/** Opens Language / Bahasa. The label is in all three languages so anyone can find it. */
function LanguageRow() {
  const t = useT();
  const { choice } = useLanguage();
  const chosen: Record<LanguageChoice, string> = { system: t("Following your phone"), en: LANGUAGE_NAMES.en, ms: LANGUAGE_NAMES.ms, zh: LANGUAGE_NAMES.zh };
  return <LinkRow icon="language-outline" label="Language / Bahasa / 语言" detail={chosen[choice]} onPress={() => router.push("/language")} />;
}

const styles = StyleSheet.create({
  links: { gap: space.sm },
});
