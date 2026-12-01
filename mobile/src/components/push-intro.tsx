import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Modal, StyleSheet, View } from "react-native";
import { useT } from "@/i18n";
import { skipPushIntro, turnOnPush, usePush } from "@/lib/push";
import { palette, radius, space, useColors } from "@/lib/theme";
import { AppText, Button } from "./ui";

/**
 * First launch: say why we'd like to send notifications before the phone asks for permission.
 * Not shown when notifications can't work yet (web, simulator, or the app isn't published).
 */
export function PushIntro() {
  const colors = useColors();
  const push = usePush();
  const t = useT();
  const [busy, setBusy] = useState(false);
  const visible = !push.unavailable && !push.prefs.asked;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => void skipPushIntro()}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: colors.surface }]} accessibilityViewIsModal>
          <View style={styles.icon}>
            <Ionicons name="notifications" size={28} color={palette.gula[900]} />
          </View>
          <AppText variant="heading" accessibilityRole="header">
            {t("Stay in the know?")}
          </AppText>
          <AppText muted>{t("We'd like to tell you when:")}</AppText>
          <AppText>• {t("big news breaks in Melaka (a few times a week at most)")}</AppText>
          <AppText>• {t("our team answers or decides on a report you sent")}</AppText>
          <AppText variant="small" faint>
            {t("You can change this any time in Account › Notifications.")}
          </AppText>
          <Button
            label={t("Turn on notifications")}
            icon="notifications-outline"
            busy={busy}
            onPress={async () => {
              setBusy(true);
              await turnOnPush();
              setBusy(false);
            }}
          />
          <Button label={t("Not now")} tone="secondary" onPress={() => void skipPushIntro()} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(23,20,17,0.6)", justifyContent: "flex-end" },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: space.xl, gap: space.md, paddingBottom: space.xxl },
  icon: { width: 52, height: 52, borderRadius: radius.pill, backgroundColor: palette.marigold[400], alignItems: "center", justifyContent: "center" },
});
