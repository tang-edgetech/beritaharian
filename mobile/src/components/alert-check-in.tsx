import type { AlertReactionStatus } from "@cendol/api-client";
import { Ionicons } from "@expo/vector-icons";
import { router, usePathname } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, AppState, Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useT } from "@/i18n";
import { answerAlert, doneAsking, lookAround, rememberAsked, useCheckIn } from "@/lib/alert-check-in";
import { errorMessage } from "@/lib/api";
import { distanceLabel } from "@/lib/format";
import { usePush } from "@/lib/push";
import { session, useSession } from "@/lib/session";
import { fonts, palette, radius, space, useColors, useIsDark } from "@/lib/theme";
import { ANSWERS } from "./alert-reactions";
import { alertRoute } from "./civic";
import { BrandIcon } from "./places";
import { AppText, Button, IconButton } from "./ui";

/** Let the screen load first. */
const WAIT_MS = 5000;
/** Never over a form or someone's account. */
const QUIET = /^\/(sign-in|register|verify|two-factor|forgot-password|reset-password|report|my-reports|account|account-privacy|notifications|language)(\/|$)/;
/** Clear of the bottom tabs. */
const ABOVE_TABS = 64;

/**
 * "Is this still happening?": a small card for readers close to an active alert. It comes up by itself only when the
 * app may already read the location, so nobody gets a surprise question; "I'm Nearby" on the alerts screen asks everyone else.
 */
export function AlertCheckIn() {
  const t = useT();
  const colors = useColors();
  const isDark = useIsDark();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const { token } = useSession();
  const push = usePush();
  const { looking, alerts, note } = useCheckIn();
  const [busy, setBusy] = useState<AlertReactionStatus | null>(null);
  const [result, setResult] = useState<{ ref: string; ok: boolean; text: string } | null>(null);

  // the first-launch question about notifications comes first
  const quiet = QUIET.test(pathname) || (!push.unavailable && !push.prefs.asked);

  // look a moment after the app opens or comes back to the front
  useEffect(() => {
    if (quiet) return;
    const look = () => setTimeout(() => void lookAround(false), WAIT_MS);
    let timer = look();
    const subscription = AppState.addEventListener("change", (now) => {
      clearTimeout(timer);
      if (now === "active") timer = look();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [quiet]);

  const first = alerts[0];
  // an alert's own page already asks "Are you there now?"
  const alert = first && !quiet && pathname !== alertRoute(first.ref) ? first : null;
  const askedRef = alert?.ref;
  useEffect(() => {
    if (askedRef) void rememberAsked(askedRef);
  }, [askedRef]);

  if (quiet || (!looking && !note && !alert)) return null;

  const said = alert && result?.ref === alert.ref ? result : null;
  const distance = distanceLabel(alert?.distance_m);
  const accent = isDark ? palette.red[400] : palette.red[700];

  async function answer(ref: string, status: AlertReactionStatus) {
    if (!token) {
      session.rememberReturn(alertRoute(ref));
      router.push("/sign-in");
      return;
    }
    setBusy(status);
    setResult(null);
    try {
      const { message } = await answerAlert(ref, status);
      setResult({ ref, ok: true, text: message });
    } catch (error) {
      setResult({ ref, ok: false, text: errorMessage(error) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <View
      accessibilityLabel={t("Alerts Near You")}
      accessibilityLiveRegion="polite"
      style={[styles.card, { bottom: insets.bottom + ABOVE_TABS, backgroundColor: colors.surface, borderColor: accent }]}
    >
      {looking ? (
        <View style={styles.inline}>
          <ActivityIndicator size="small" color={colors.text} />
          <AppText variant="smallStrong" style={styles.grow}>
            {t("Looking for alerts near you…")}
          </AppText>
        </View>
      ) : null}

      {note ? (
        <>
          <View style={styles.top}>
            <AppText variant="smallStrong" style={styles.grow}>
              {note.text}
            </AppText>
            <IconButton icon="close" label={t("Close this card")} size={36} onPress={() => doneAsking()} />
          </View>
          {note.settings && Platform.OS !== "web" ? (
            <Button
              small
              tone="secondary"
              icon="settings-outline"
              label={t("Open Settings")}
              onPress={() => {
                doneAsking();
                void Linking.openSettings().catch(() => undefined);
              }}
            />
          ) : null}
        </>
      ) : null}

      {alert ? (
        <>
          <View style={styles.top}>
            <View style={[styles.grow, styles.words]}>
              <View style={styles.inline}>
                <BrandIcon name={alert.type?.icon ?? "triangle-alert"} size={18} color={accent} />
                <AppText variant="smallStrong" color={accent} accessibilityRole="header" style={styles.grow}>
                  {t("Is this still happening?")}
                </AppText>
              </View>
              <Pressable onPress={() => router.push(alertRoute(alert.ref))} accessibilityRole="link" accessibilityLabel={alert.title}>
                <AppText variant="subheading" numberOfLines={2}>
                  {alert.title}
                </AppText>
              </Pressable>
              <AppText variant="small" muted>
                {[alert.place ?? alert.area?.name, distance].filter(Boolean).join(" · ")}
              </AppText>
            </View>
            <IconButton icon="close" label={t("Close this card")} size={36} onPress={() => doneAsking()} />
          </View>
          {said?.ok ? (
            <AppText variant="smallStrong" color={colors.success}>
              {said.text}
            </AppText>
          ) : (
            <>
              <View style={styles.choices} accessibilityLabel={t("What you see there now")}>
                {(Object.keys(ANSWERS) as AlertReactionStatus[]).map((status) => {
                  const look = ANSWERS[status];
                  const tone = isDark ? look.dark : look.light;
                  return (
                    <Pressable
                      key={status}
                      onPress={() => void answer(alert.ref, status)}
                      disabled={busy !== null}
                      accessibilityRole="button"
                      accessibilityLabel={t(look.label)}
                      accessibilityState={{ disabled: busy !== null, busy: busy === status }}
                      style={({ pressed }) => [styles.choice, { borderColor: colors.border }, (pressed || (busy !== null && busy !== status)) && styles.dim]}
                    >
                      {busy === status ? <ActivityIndicator size="small" color={tone} /> : <Ionicons name={look.icon} size={20} color={tone} />}
                      <Text style={[styles.choiceLabel, { color: colors.text }]}>{t(look.label)}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {said ? (
                <AppText variant="smallStrong" color={colors.danger} accessibilityRole="alert">
                  {said.text}
                </AppText>
              ) : null}
              <AppText variant="small" muted>
                {token ? t("We check your location to see that you're nearby. It isn't saved.") : t("Sign in to answer. Each reader counts once.")}
              </AppText>
            </>
          )}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: "absolute",
    left: space.md,
    right: space.md,
    maxWidth: 480,
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.card,
    borderWidth: 2,
    elevation: 8,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  top: { flexDirection: "row", alignItems: "flex-start", gap: space.sm },
  grow: { flex: 1 },
  words: { gap: space.xs },
  inline: { flexDirection: "row", alignItems: "center", gap: space.sm },
  choices: { flexDirection: "row", gap: space.sm },
  choice: { flex: 1, minHeight: 64, alignItems: "center", justifyContent: "center", gap: space.xs, borderWidth: 2, borderRadius: radius.control, padding: 6 },
  choiceLabel: { fontFamily: fonts.bodyBold, fontSize: 12, lineHeight: 15, textAlign: "center" },
  dim: { opacity: 0.6 },
});
