import type { ErrorBoundaryProps } from "expo-router";
import { usePathname } from "expo-router";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { AppText, Button } from "@/components/ui";
import { useT } from "@/i18n";
import { reportError } from "@/lib/error-report";
import { space, useColors } from "@/lib/theme";

/** Shown instead of a screen that crashed. The error is sent to our log. */
export function AppError({ error, retry }: ErrorBoundaryProps) {
  const colors = useColors();
  const path = usePathname();
  const t = useT();
  useEffect(() => reportError(error, path), [error, path]);

  return (
    <View style={[styles.page, { backgroundColor: colors.background }]}>
      <AppText variant="title" accessibilityRole="header">
        {t("Something went wrong")}
      </AppText>
      <AppText muted>{t("We've been told about it. Please try again.")}</AppText>
      <Button label={t("Try again")} icon="refresh-outline" onPress={() => void retry()} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: "center", gap: space.md, padding: space.lg },
});
