import type { PublicArticle, TruthLabel } from "@cendol/api-client";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { msg, useLang, useT } from "@/i18n";
import { timeAgo } from "@/lib/format";
import { fonts, palette, radius, space, toneFor, useColors, useIsDark } from "@/lib/theme";
import { MediaImage } from "./media";
import { AppText, type IconName } from "./ui";

/* Story cards and labels for the news feed, matching the website's Kopitiam Board. */

export const articleRoute = (slug: string) => `/news/${encodeURIComponent(slug)}`;
export const sectionRoute = (slug: string) => `/news/section/${encodeURIComponent(slug)}`;
export const topicRoute = (slug: string) => `/news/topic/${encodeURIComponent(slug)}`;

const TRUTH: Record<TruthLabel, { text: string; hint: string; icon: IconName; light: string; dark: string }> = {
  verified: { text: msg("Verified"), hint: msg("Our verifiers checked the facts and sources before publishing."), icon: "checkmark-circle", light: palette.pandan[700], dark: palette.pandan[300] },
  developing: { text: msg("Developing"), hint: msg("Published quickly because it is urgent. Facts are still being checked and may change."), icon: "alert-circle", light: palette.satay[700], dark: palette.satay[400] },
  corrected: { text: msg("Corrected"), hint: msg("This story was corrected after it was published."), icon: "create-outline", light: palette.gula[700], dark: palette.gula[300] },
};

/** How far to trust a story, plus "Breaking". The meaning is read out to screen readers (no tooltips on phones). */
export function TruthBadge({ label, breaking }: { label: TruthLabel | null; breaking?: boolean }) {
  const isDark = useIsDark();
  const t = useT();
  const item = label ? TRUTH[label] : null;
  if (!item && !breaking) return null;
  return (
    <View style={styles.badges}>
      {breaking ? (
        <View style={styles.badge} accessible accessibilityLabel={t("Breaking news")}>
          <Ionicons name="flash" size={13} color={isDark ? palette.red[400] : palette.red[700]} />
          <Text style={[styles.badgeText, { color: isDark ? palette.red[400] : palette.red[700] }]}>{t("Breaking")}</Text>
        </View>
      ) : null}
      {item ? (
        <View style={styles.badge} accessible accessibilityLabel={`${t(item.text)}. ${t(item.hint)}`}>
          <Ionicons name={item.icon} size={13} color={isDark ? item.dark : item.light} />
          <Text style={[styles.badgeText, { color: isDark ? item.dark : item.light }]}>{t(item.text)}</Text>
        </View>
      ) : null}
    </View>
  );
}

export function CategoryLabel({ article }: { article: Pick<PublicArticle, "category" | "area"> }) {
  const isDark = useIsDark();
  const colors = useColors();
  if (!article.category && !article.area) return null;
  const tone = toneFor(article.category?.color, isDark);
  return (
    <Text style={[styles.categoryLine]} numberOfLines={1}>
      {article.category ? <Text style={{ color: tone.text, fontFamily: fonts.bodyBold }}>{article.category.name}</Text> : null}
      {article.category && article.area ? <Text style={{ color: colors.textFaint }}> · </Text> : null}
      {article.area ? <Text style={{ color: colors.textMuted }}>{article.area.name}</Text> : null}
    </Text>
  );
}

/** The big story at the top of the feed. */
export function LeadStory({ article }: { article: PublicArticle }) {
  const t = useT();
  return (
    <Pressable onPress={() => router.push(articleRoute(article.slug))} accessibilityRole="link" accessibilityLabel={article.title} style={({ pressed }) => [styles.lead, pressed && styles.pressed]}>
      <MediaImage media={article.cover} size="large" style={styles.leadImage} />
      <CategoryLabel article={article} />
      <TruthBadge label={article.truth_label} breaking={article.is_breaking} />
      <AppText variant="title">{article.title}</AppText>
      {article.excerpt ? <AppText muted>{article.excerpt}</AppText> : null}
      <AppText variant="small" faint>
        {timeAgo(article.published_at)} · {t("{count} min read", { count: article.reading_minutes })}
      </AppText>
    </Pressable>
  );
}

/** A story in a list: words on the left, picture on the right. */
export function StoryRow({ article, rank }: { article: PublicArticle; rank?: number }) {
  const colors = useColors();
  useLang(); // re-render the "time ago" line when the language changes
  return (
    <Pressable
      onPress={() => router.push(articleRoute(article.slug))}
      accessibilityRole="link"
      accessibilityLabel={article.title}
      style={({ pressed }) => [styles.row, { borderBottomColor: colors.border }, pressed && styles.pressed]}
    >
      {rank !== undefined ? <Text style={[styles.rank, { color: palette.marigold[500] }]}>{rank}</Text> : null}
      <View style={styles.rowText}>
        <CategoryLabel article={article} />
        <AppText variant="subheading" numberOfLines={3}>
          {article.title}
        </AppText>
        <TruthBadge label={article.truth_label === "verified" ? null : article.truth_label} breaking={article.is_breaking} />
        <AppText variant="small" faint>
          {timeAgo(article.published_at)}
        </AppText>
      </View>
      {rank === undefined ? <MediaImage media={article.cover} size="thumb" style={styles.rowImage} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  badges: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
  badge: { flexDirection: "row", alignItems: "center", gap: 3 },
  badgeText: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 0.8, textTransform: "uppercase" },
  categoryLine: { fontSize: 13, fontFamily: fonts.body },
  lead: { gap: space.sm },
  leadImage: { aspectRatio: 16 / 10, borderRadius: radius.card },
  row: { flexDirection: "row", gap: space.md, paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth, alignItems: "flex-start" },
  rowText: { flex: 1, gap: 4 },
  rowImage: { width: 96, height: 72, borderRadius: radius.control },
  rank: { fontFamily: fonts.displayBlack, fontSize: 28, width: 28, lineHeight: 32 },
  pressed: { opacity: 0.75 },
});
