import { router } from "expo-router";
import { useState } from "react";
import { Linking } from "react-native";
import { AppText, Button, Card, FormMessage, Screen, SwitchRow } from "@/components/ui";
import { setPushTopic, turnOffPush, turnOnPush, usePush } from "@/lib/push";
import { useSession } from "@/lib/session";

/** Account › Notifications: one main switch and one per topic. */
export default function NotificationsScreen() {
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
      {push.unavailable ? <FormMessage tone="warning">{push.unavailable}</FormMessage> : null}
      {push.permission === "denied" && !off ? (
        <Card>
          <AppText>Notifications are turned off for Cendol Satay in your phone&apos;s settings.</AppText>
          <Button small tone="secondary" label="Open phone settings" onPress={() => void Linking.openSettings()} />
        </Card>
      ) : null}
      {!push.serverReady && !off ? <FormMessage tone="warning">Notifications are being set up on our side. Your choices are saved and will start working soon.</FormMessage> : null}
      {push.problem ? <FormMessage>{push.problem}</FormMessage> : null}

      <Card>
        <SwitchRow label="Allow notifications" value={push.prefs.enabled && !off} disabled={off || busy} onChange={(v) => void toggleMain(v)} />
        <SwitchRow
          label="Breaking news"
          value={push.prefs.breaking_news}
          disabled={off || !push.prefs.enabled}
          onChange={(v) => void setPushTopic("breaking_news", v)}
          hint="Big news in Melaka, a few times a week at most."
        />
        <SwitchRow
          label="Updates on my reports"
          value={push.prefs.report_updates}
          disabled={off || !push.prefs.enabled}
          onChange={(v) => void setPushTopic("report_updates", v)}
          hint={token ? "When our team asks you something or decides on a report you sent." : "Sign in so we know which reports are yours."}
        />
      </Card>
      {!token ? <Button tone="secondary" label="Sign in" onPress={() => router.push("/sign-in")} /> : null}
    </Screen>
  );
}
