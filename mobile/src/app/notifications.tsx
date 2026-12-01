import { router } from "expo-router";
import { useState } from "react";
import { Linking } from "react-native";
import { AppText, Button, Card, FormMessage, Screen, SwitchRow } from "@/components/ui";
import { useT } from "@/i18n";
import { setPushTopic, turnOffPush, turnOnPush, usePush } from "@/lib/push";
import { useSession } from "@/lib/session";

/** Account › Notifications: one main switch and one per topic. */
export default function NotificationsScreen() {
  const t = useT();
  const push = usePush();
  const { token } = useSession();
  const [busy, setBusy] = useState(false);
  const off = Boolean(push.unavailable);

  async function toggleMain(on: boolean) {
    setBusy(true);
    if (on) await turnOnPush();
    else await turnOffPush();
    setBusy(false);
  }

  return (
    <Screen>
      {push.unavailable ? <FormMessage tone="warning">{t(push.unavailable)}</FormMessage> : null}
      {push.permission === "denied" && !off ? (
        <Card>
          <AppText>{t("Notifications are turned off for Cendol Satay in your phone's settings.")}</AppText>
          <Button small tone="secondary" label={t("Open phone settings")} onPress={() => void Linking.openSettings()} />
        </Card>
      ) : null}
      {!push.serverReady && !off ? <FormMessage tone="warning">{t("Notifications are being set up on our side. Your choices are saved and will start working soon.")}</FormMessage> : null}
      {push.problem ? <FormMessage>{t(push.problem)}</FormMessage> : null}

      <Card>
        <SwitchRow label={t("Allow notifications")} value={push.prefs.enabled && !off} disabled={off || busy} onChange={(v) => void toggleMain(v)} />
        <SwitchRow
          label={t("Breaking news")}
          value={push.prefs.breaking_news}
          disabled={off || !push.prefs.enabled}
          onChange={(v) => void setPushTopic("breaking_news", v)}
          hint={t("Big news in Melaka, a few times a week at most.")}
        />
        <SwitchRow
          label={t("Updates on my reports")}
          value={push.prefs.report_updates}
          disabled={off || !push.prefs.enabled}
          onChange={(v) => void setPushTopic("report_updates", v)}
          hint={token ? t("When our team asks you something or decides on a report you sent.") : t("Sign in so we know which reports are yours.")}
        />
      </Card>
      {!token ? <Button tone="secondary" label={t("Sign in")} onPress={() => router.push("/sign-in")} /> : null}
    </Screen>
  );
}
