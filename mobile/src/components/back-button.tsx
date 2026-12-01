import { router } from "expo-router";
import { useT } from "@/i18n";
import { useColors } from "@/lib/theme";
import { IconButton } from "./ui";

/**
 * The back arrow on every screen above the tabs. When a screen was opened straight from a notification
 * (nothing to go back to), it goes to the news feed instead, so there is always a way out.
 */
export function BackButton() {
  const colors = useColors();
  const t = useT();
  return (
    <IconButton
      icon="arrow-back"
      label={t("Go back")}
      color={colors.text}
      style={{ marginLeft: -6, marginRight: 8 }}
      onPress={() => {
        if (router.canGoBack()) router.back();
        else router.replace("/");
      }}
    />
  );
}
