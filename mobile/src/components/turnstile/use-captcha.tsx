import { Ionicons } from "@expo/vector-icons";
import { useCallback, useState, type ReactNode } from "react";
import { View } from "react-native";
import { AppText } from "@/components/ui";
import { useT } from "@/i18n";
import { useCaptchaConfig } from "@/lib/captcha";
import { useColors } from "@/lib/theme";
import { Turnstile } from "./turnstile";

/**
 * Everything a form needs for the "are you a person" check: the widget (null when switched off),
 * the fields to send, whether the token is still missing, and reset() to call after every attempt
 * (a token only works once).
 */
export function useCaptcha(action: string): {
  enabled: boolean;
  widget: ReactNode;
  missing: boolean;
  fields: { captcha_token?: string };
  reset: () => void;
} {
  const config = useCaptchaConfig();
  const colors = useColors();
  const t = useT();
  const [token, setToken] = useState<string | null>(null);
  const [resetSignal, setResetSignal] = useState(0);
  const reset = useCallback(() => {
    setToken(null);
    setResetSignal((n) => n + 1);
  }, []);
  const enabled = Boolean(config);
  return {
    enabled,
    widget: config ? (
      <View style={{ gap: 6 }} accessibilityLabel={t("Quick check that you're a person")}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Ionicons name="shield-checkmark-outline" size={16} color={colors.text} />
          <AppText variant="label">{t("Quick check that you're a person")}</AppText>
        </View>
        <Turnstile siteKey={config.site_key} action={action} onToken={setToken} resetSignal={resetSignal} />
      </View>
    ) : null,
    missing: enabled && !token,
    fields: token ? { captcha_token: token } : {},
    reset,
  };
}
