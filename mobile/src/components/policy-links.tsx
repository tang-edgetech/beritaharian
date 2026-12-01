import { StyleSheet, View } from "react-native";
import { AppText, LinkRow } from "@/components/ui";
import { siteLink } from "@/lib/config";
import { openLink } from "@/lib/links";
import { space } from "@/lib/theme";

const PAGES = [
  { path: "/about", label: "About Cendol Satay", icon: "information-circle-outline" },
  { path: "/standards", label: "How we check stories", icon: "checkmark-done-outline" },
  { path: "/privacy", label: "Privacy notice", icon: "lock-closed-outline" },
  { path: "/terms", label: "Terms of use", icon: "document-text-outline" },
] as const;

/** About and policy pages on the website, opened in the browser. Hidden when the site address isn't set. */
export function PolicyLinks() {
  const pages = PAGES.map((page) => ({ ...page, url: siteLink(page.path) })).filter((page) => page.url);
  if (pages.length === 0) return null;
  return (
    <View style={styles.list}>
      <AppText variant="small" muted accessibilityRole="header">
        About and policies
      </AppText>
      {pages.map((page) => (
        <LinkRow key={page.path} icon={page.icon} label={page.label} onPress={() => void openLink(page.url as string)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
});
