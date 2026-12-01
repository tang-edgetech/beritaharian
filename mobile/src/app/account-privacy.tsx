import type { CloseAccountInput, MessageResponse } from "@cendol/api-client";
import { Redirect, router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { PasswordConfirm } from "@/components/password-confirm";
import { AppText, Button, Card, FormMessage, Screen, TextLink } from "@/components/ui";
import { msg, useT } from "@/i18n";
import { api, downloadText, errorMessage, fieldErrors } from "@/lib/api";
import { siteLink } from "@/lib/config";
import { notice } from "@/lib/dialogs";
import { openLink } from "@/lib/links";
import { saveTextFile } from "@/lib/save-file";
import { session, useSession } from "@/lib/session";
import { space } from "@/lib/theme";

/** Account › Privacy: a copy of your data, and closing your account (PDPA; app stores require deleting in the app). */
export default function AccountPrivacyScreen() {
  const t = useT();
  const { token } = useSession();
  const privacy = siteLink("/privacy");
  if (!token) return <Redirect href="/account" />;

  return (
    <Screen>
      <AppText muted>{t("Get a copy of what we hold about you, or close your account.")}</AppText>
      {privacy ? <TextLink label={t("Read our privacy notice")} onPress={() => void openLink(privacy)} /> : null}
      <DownloadCard />
      <CloseCard />
    </Screen>
  );
}

function DownloadCard() {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  async function download() {
    setBusy(true);
    setMessage(null);
    try {
      const { text, filename } = await downloadText("account/export", "cendol-satay-my-data.json");
      const shared = await saveTextFile(text, filename, "application/json");
      setMessage(
        shared
          ? { tone: "success", text: t("Your file is ready. It's a JSON file you can open in any text editor.") }
          : { tone: "error", text: t("This phone can't share files. Please try on the Cendol Satay website instead.") },
      );
    } catch (error) {
      setMessage({ tone: "error", text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        {t("Download a copy of my data")}
      </AppText>
      <AppText muted>{t("One file with your account details, profile, reviews, reports and the messages our team sent you, place claims, recent sign-ins and the devices you use.")}</AppText>
      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}
      <Button label={t("Download my data")} icon="download-outline" busy={busy} onPress={() => void download()} />
    </Card>
  );
}

const WHAT_HAPPENS = [
  msg("Your name, email, phone, password and two-step sign-in are wiped, and you can't sign in again."),
  msg("Your reviews come off the app and website, and the places' ratings are worked out again without them."),
  msg("Reports our team hasn't started on are withdrawn and their files deleted."),
  msg("Reports our team is already working on stay with them (and with the police, if they were handed over) until our normal clean-up, but no longer show who sent them."),
  msg("Place claims still waiting are dropped with their documents, and your phones and sign-ins are removed."),
];

function CloseCard() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [message, setMessage] = useState<string | null>(null);

  async function close(password: string) {
    if (!password) {
      setPasswordError(t("Please type your password to confirm."));
      return;
    }
    setBusy(true);
    setPasswordError(undefined);
    try {
      const result = await api.delete<MessageResponse>("account", { password } satisfies CloseAccountInput);
      setOpen(false);
      // leave this screen first, then forget the sign-in; signing out also registers this phone
      // for notifications again without the account (see lib/push.ts)
      router.replace("/");
      session.clear();
      notice(t("Account closed"), result.message);
    } catch (error) {
      const field = fieldErrors(error).password;
      if (field) {
        setPasswordError(field);
      } else {
        setOpen(false);
        setMessage(errorMessage(error));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        {t("Close my account")}
      </AppText>
      <AppText muted>{t("This is for good. You may want to download your data first. When you close your account:")}</AppText>
      <View style={styles.list}>
        {WHAT_HAPPENS.map((line) => (
          <AppText key={line} variant="small">
            {`• ${t(line)}`}
          </AppText>
        ))}
      </View>
      <AppText variant="small" muted>
        {t("If you manage a place on Cendol Satay, or you work for us, please contact us instead.")}
      </AppText>
      {message ? <FormMessage>{message}</FormMessage> : null}
      <Button
        label={t("Close my account")}
        icon="person-remove-outline"
        tone="danger"
        accessibilityHint={t("Asks for your password before anything is deleted")}
        onPress={() => {
          setMessage(null);
          setPasswordError(undefined);
          setOpen(true);
        }}
      />
      <PasswordConfirm
        visible={open}
        title={t("Close your account for good?")}
        message={t("This can't be undone. Type your password to confirm it's you.")}
        confirmLabel={t("Close my account")}
        cancelLabel={t("Keep my account")}
        busy={busy}
        error={passwordError}
        onConfirm={(password) => void close(password)}
        onCancel={() => setOpen(false)}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.xs },
});
