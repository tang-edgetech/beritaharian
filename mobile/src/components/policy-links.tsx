import { StyleSheet, View } from "react-native";
import { AppText, LinkRow } from "@/components/ui";
import { msg, useT } from "@/i18n";
import { siteLink } from "@/lib/config";
import { openLink } from "@/lib/links";
import { space } from "@/lib/theme";

const PAGES = [
  { path: "/about", label: msg("About Cendol Satay"), icon: "information-circle-outline" },
  { path: "/standards", label: msg("How we check stories"), icon: "checkmark-done-outline" },
  { path: "/privacy", label: msg("Privacy notice"), icon: "lock-closed-outline" },
  { path: "/terms", label: msg("Terms of use"), icon: "document-text-outline" },
] as const;

/** About and policy pages on the website, opened in the browser. Hidden when the site address isn't set. */
export function PolicyLinks() {
  const t = useT(); // also re-reads the links (/ms/... or /zh/... pages) when the language changes
  const pages = PAGES.map((page) => ({ ...page, url: siteLink(page.path) })).filter((page) => page.url);
  if (pages.length === 0) return null;
  return (
    <View style={styles.list}>
      <AppText variant="small" muted accessibilityRole="header">
        {t("About and policies")}
      </AppText>
      {pages.map((page) => (
        <LinkRow key={page.path} icon={page.icon} label={t(page.label)} onPress={() => void openLink(page.url as string)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
});
