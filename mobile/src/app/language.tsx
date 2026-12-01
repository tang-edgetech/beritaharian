import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, View } from "react-native";
import { AppText, Card, Screen } from "@/components/ui";
import { language, LANGUAGE_NAMES, useLanguage, useT, type LanguageChoice } from "@/i18n";
import { useSession } from "@/lib/session";
import { radius, space, useColors } from "@/lib/theme";

/**
 * Language / Bahasa / 语言: follow the phone, or always English, Bahasa Melayu or Chinese.
 * The app switches straight away; for a signed-in reader the root layout also saves it on their account,
 * so emails and notifications follow.
 */
export default function LanguageScreen() {
  const t = useT();
  const colors = useColors();
  const { choice } = useLanguage();
  const { token } = useSession();

  const options: { value: LanguageChoice; label: string; detail?: string }[] = [
    { value: "system", label: t("Follow my phone"), detail: t("Bahasa Melayu or Chinese when your phone is set to one of them, otherwise English.") },
    { value: "en", label: LANGUAGE_NAMES.en },
    { value: "ms", label: LANGUAGE_NAMES.ms },
    { value: "zh", label: LANGUAGE_NAMES.zh },
  ];

  return (
    <Screen>
      <AppText variant="title" accessibilityRole="header">
        Language / Bahasa / 语言
      </AppText>
      <AppText muted>{t("Choose the language for the app. Stories not yet written in your language stay in English.")}</AppText>
      <Card padded={false}>
        <View accessibilityRole="radiogroup">
          {options.map((option, i) => {
            const selected = option.value === choice;
            return (
              <Pressable
                key={option.value}
                onPress={() => language.choose(option.value)}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                accessibilityLabel={option.detail ? `${option.label}. ${option.detail}` : option.label}
                style={({ pressed }) => [styles.option, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }, pressed && { backgroundColor: colors.surfaceMuted }]}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <AppText variant="bodyStrong">{option.label}</AppText>
                  {option.detail ? (
                    <AppText variant="small" muted>
                      {option.detail}
                    </AppText>
                  ) : null}
                </View>
                <Ionicons name={selected ? "radio-button-on" : "radio-button-off"} size={22} color={selected ? colors.link : colors.textMuted} />
              </Pressable>
            );
          })}
        </View>
      </Card>
      {token ? (
        <AppText variant="small" muted>
          {t("Your emails and notifications will also come in this language.")}
        </AppText>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 56, paddingHorizontal: space.lg, paddingVertical: space.md, borderRadius: radius.card },
});
