import type { MeResponse, User } from "@cendol/api-client";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { AppText, Button, Card, FormMessage, LinkRow, Loading, Screen, TextField } from "@/components/ui";
import { PolicyLinks } from "@/components/policy-links";
import { api, errorMessage } from "@/lib/api";
import { confirmAction } from "@/lib/dialogs";
import { session, useSession } from "@/lib/session";
import { space } from "@/lib/theme";

/** Account: sign in or out, your name, your reports and notification switches. */
export default function AccountScreen() {
  const { token, user: reader } = useSession();

  if (!token) {
    return (
      <Screen>
        <Card>
          <AppText variant="heading" accessibilityRole="header">
            Sign in to Cendol Satay
          </AppText>
          <AppText muted>To report what&apos;s happening near you and follow what our team does with it.</AppText>
          <Button label="Sign in" onPress={() => router.push("/sign-in")} />
          <Button label="Create an account" tone="secondary" onPress={() => router.push("/register")} />
        </Card>
        <LinkRow icon="notifications-outline" label="Notifications" detail="Breaking news and report updates" onPress={() => router.push("/notifications")} />
        <PolicyLinks />
      </Screen>
    );
  }

  return <SignedIn firstName={reader?.name.split(" ")[0] ?? null} />;
}

function SignedIn({ firstName }: { firstName: string | null }) {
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
    const yes = await confirmAction({ title: "Sign out on this phone?", message: "You can sign in again any time.", confirmLabel: "Yes, sign out", cancelLabel: "Stay signed in", destructive: true });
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
        {firstName ? `Hi, ${firstName}` : "Your account"}
      </AppText>
      {error ? <FormMessage>{error}</FormMessage> : null}
      {user ? <ProfileForm key={user.id} user={user} /> : !error ? <Loading /> : null}
      <View style={styles.links}>
        <LinkRow icon="megaphone-outline" label="Your reports" detail="What you sent and what our team said" onPress={() => router.push("/my-reports")} />
        <LinkRow icon="notifications-outline" label="Notifications" detail="Breaking news and report updates" onPress={() => router.push("/notifications")} />
        <LinkRow icon="shield-checkmark-outline" label="Privacy and your data" detail="Download your data or delete your account" onPress={() => router.push("/account-privacy")} />
      </View>
      <Button label="Sign out" icon="log-out-outline" tone="danger" onPress={() => void signOut()} />
      <PolicyLinks />
    </Screen>
  );
}

function ProfileForm({ user }: { user: User }) {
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
      <TextField label="Your name" value={name} onChangeText={setName} autoComplete="name" />
      <TextField label="Email" value={user.email ?? ""} editable={false} hint="Ask us if you need to change it." />
      <Button label="Save" busy={busy} onPress={() => void save()} />
    </Card>
  );
}

const styles = StyleSheet.create({
  links: { gap: space.sm },
});
