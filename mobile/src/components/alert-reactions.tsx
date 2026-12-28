import type { AlertReactionStatus, AlertReactions as Reactions } from "@cendol/api-client";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { msg, useLang, useT } from "@/i18n";
import { answerAlert, doneAsking } from "@/lib/alert-check-in";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { session, useSession } from "@/lib/session";
import { fonts, palette, radius, space, useColors, useIsDark } from "@/lib/theme";
import { alertRoute } from "./civic";
import { AppText, Card, FormMessage, type IconName } from "./ui";

/** What a reader can say they see at an alert, here and on the "Is this still happening?" card. */
export const ANSWERS: Record<AlertReactionStatus, { label: string; icon: IconName; light: string; dark: string }> = {
  still_there: { label: msg("Still There"), icon: "warning-outline", light: palette.marigold[500], dark: palette.marigold[400] },
  getting_worse: { label: msg("Getting Worse"), icon: "trending-up-outline", light: palette.satay[700], dark: palette.satay[400] },
  cleared: { label: msg("No Longer There"), icon: "checkmark-circle-outline", light: palette.pandan[700], dark: palette.pandan[300] },
};

/**
 * "Are you there now?" answers and an Agree button under an alert, like the website.
 * Everyone sees the counts; tapping without an account goes to sign in and comes back here.
 */
export function AlertReactions({ alertRef, onChange }: { alertRef: string; /** after the reader answers or agrees */ onChange?: (data: Reactions) => void }) {
  const t = useT();
  const lang = useLang();
  const colors = useColors();
  const isDark = useIsDark();
  const { token } = useSession();
  const [data, setData] = useState<Reactions | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const ref = encodeURIComponent(alertRef);

  useEffect(() => {
    let live = true;
    api
      .get<{ data: Reactions }>(token ? `me/alerts/${ref}/reactions` : `public/alerts/${ref}/reactions`)
      .then((r) => live && setData(r.data))
      .catch(() => live && setData(null));
    return () => {
      live = false;
    };
  }, [token, ref]);

  if (!data || !data.enabled) return null;

  async function act(key: string, call: () => Promise<{ message: string; data: Reactions }>) {
    if (!token) {
      session.rememberReturn(alertRoute(alertRef));
      router.push("/sign-in");
      return;
    }
    setBusy(key);
    setMessage(null);
    try {
      const r = await call();
      setData(r.data);
      onChange?.(r.data);
      setMessage({ tone: "success", text: r.message });
    } catch (error) {
      setMessage({ tone: "error", text: errorMessage(error) });
    } finally {
      setBusy(null);
    }
  }

  const mine = data.mine;
  const setStatus = (key: AlertReactionStatus) =>
    act(key, async () => {
      const answer = await answerAlert(alertRef, mine?.status === key ? null : key);
      // no need for the check-in card to ask the same thing
      doneAsking(alertRef);
      return answer;
    });
  const agree = () => act("agree", () => api.post(`me/alerts/${ref}/reactions/agree`));
  const latest = data.statuses.filter((s) => s.last_at).sort((a, b) => (b.last_at ?? "").localeCompare(a.last_at ?? ""))[0];

  return (
    <Card style={styles.card}>
      {data.open ? (
        <>
          <View style={styles.heading}>
            <AppText variant="subheading" accessibilityRole="header">
              {t("Are you there now?")}
            </AppText>
            <AppText variant="small" muted>
              {t("Tell other readers what you see. Answers from the last {hours} hours are counted.", { hours: data.fresh_hours })}
            </AppText>
          </View>
          <View style={styles.choices} accessibilityLabel={t("What you see there now")}>
            {data.statuses.map((s) => {
              const meta = ANSWERS[s.key];
              const on = mine?.status === s.key;
              const tone = isDark ? meta.dark : meta.light;
              return (
                <Pressable
                  key={s.key}
                  onPress={() => void setStatus(s.key)}
                  disabled={busy !== null}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on, busy: busy === s.key }}
                  accessibilityLabel={`${t(meta.label)}, ${s.count}`}
                  accessibilityHint={on ? t("Tap again to remove your answer") : undefined}
                  style={({ pressed }) => [styles.choice, { borderColor: on ? tone : colors.border, backgroundColor: on ? colors.surfaceMuted : "transparent" }, pressed && styles.pressed]}
                >
                  {busy === s.key ? <ActivityIndicator size="small" color={tone} /> : <Ionicons name={meta.icon} size={18} color={tone} />}
                  <Text style={[styles.choiceLabel, { color: colors.text }]} numberOfLines={1}>
                    {t(meta.label)}
                  </Text>
                  <Text style={[styles.count, { color: colors.text }]}>{s.count}</Text>
                </Pressable>
              );
            })}
          </View>
          {data.expires_at ? (
            <AppText variant="small" muted>
              {t("“Still There” from someone nearby keeps this alert up longer. We check your location to see that you're nearby. It isn't saved.")}
            </AppText>
          ) : null}
          <AppText variant="small" faint>
            {latest?.last_at
              ? t("Latest answer: {answer}, {time}", { answer: t(ANSWERS[latest.key].label), time: formatDateTime(latest.last_at, lang) })
              : t("No one has answered yet. Be the first.")}
          </AppText>
        </>
      ) : (
        <AppText variant="bodyStrong" accessibilityRole="header">
          {t("Did this alert help?")}
        </AppText>
      )}

      <View style={styles.agreeRow}>
        <Pressable
          onPress={() => void agree()}
          disabled={busy !== null}
          accessibilityRole="button"
          accessibilityState={{ selected: Boolean(mine?.agreed), busy: busy === "agree" }}
          accessibilityLabel={`${mine?.agreed ? t("You agree") : t("Agree")}, ${data.agree}`}
          accessibilityHint={mine?.agreed ? t("Remove your agree mark") : t("Agree that this alert is accurate")}
          style={({ pressed }) => [
            styles.agree,
            { borderColor: mine?.agreed ? (isDark ? palette.pandan[300] : palette.pandan[700]) : colors.border },
            pressed && styles.pressed,
          ]}
        >
          {busy === "agree" ? <ActivityIndicator size="small" color={colors.text} /> : <Ionicons name={mine?.agreed ? "thumbs-up" : "thumbs-up-outline"} size={16} color={colors.text} />}
          <Text style={[styles.agreeLabel, { color: colors.text }]}>
            {mine?.agreed ? t("You agree") : t("Agree")} · {data.agree}
          </Text>
        </Pressable>
        {!token ? (
          <AppText variant="small" faint style={{ flex: 1 }}>
            {t("Sign in to answer. Each reader counts once.")}
          </AppText>
        ) : null}
      </View>

      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  heading: { gap: 2 },
  choices: { gap: space.sm },
  choice: { flexDirection: "row", alignItems: "center", gap: space.sm, borderWidth: 2, borderRadius: radius.control, paddingHorizontal: space.md, minHeight: 48 },
  choiceLabel: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 15 },
  count: { fontFamily: fonts.bodyBold, fontSize: 15, fontVariant: ["tabular-nums"] },
  agreeRow: { flexDirection: "row", alignItems: "center", gap: space.md, flexWrap: "wrap" },
  agree: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 2, borderRadius: radius.pill, paddingHorizontal: space.lg, minHeight: 44 },
  agreeLabel: { fontFamily: fonts.bodyBold, fontSize: 14 },
  pressed: { opacity: 0.75 },
});
