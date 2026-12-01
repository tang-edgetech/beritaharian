import type { PublicArticle } from "@cendol/api-client";
import { Ionicons } from "@expo/vector-icons";
import { Stack, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { Pressable, RefreshControl, Share, StyleSheet, View } from "react-native";
import { MediaImage } from "@/components/media";
import { CategoryLabel, StoryRow, TruthBadge } from "@/components/news";
import { RichText } from "@/components/rich-text";
import { AppText, Button, Card, EmptyState, IconButton, Loading, Screen, SectionTitle } from "@/components/ui";
import { ping } from "@/lib/api";
import { siteLink } from "@/lib/config";
import { notice } from "@/lib/dialogs";
import { formatDateTime, formatLongDate } from "@/lib/format";
import { openLink } from "@/lib/links";
import { palette, radius, space, useColors, useIsDark } from "@/lib/theme";
import { useApi } from "@/lib/use-api";

// one read per story per day from this phone, like the website's view counter
const counted = new Set<string>();

function useViewCounter(slug: string | undefined) {
  useEffect(() => {
    if (!slug) return;
    const key = `${slug}:${new Date().toISOString().slice(0, 10)}`;
    if (counted.has(key)) return;
    // only count people who stay a few seconds
    const timer = setTimeout(() => {
      counted.add(key);
      ping(`public/articles/${encodeURIComponent(slug)}/view`);
    }, 4000);
    return () => clearTimeout(timer);
  }, [slug]);
}

async function shareStory(article: PublicArticle) {
  const link = siteLink(`/news/${article.category?.slug ?? "local"}/${article.slug}`);
  try {
    await Share.share({ title: article.title, message: link ? `${article.title} ${link}` : article.title, url: link ?? undefined });
  } catch {
    notice("Can't share right now", "Your phone didn't open the share menu. Please try again.");
  }
}

/** One story: truth label, the body, corrections and sources, and sharing. */
export default function ArticleScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const colors = useColors();
  const isDark = useIsDark();
  const page = useApi<{ data: PublicArticle; related: PublicArticle[] }>(slug ? `public/articles/${encodeURIComponent(slug)}` : null);
  const article = page.data?.data;
  useViewCounter(article?.slug);

  if (page.loading && !article) return <Loading label="Loading the story" />;
  if (!article) {
    return (
      <Screen>
        <EmptyState
          icon={page.notFound ? "document-outline" : "cloud-offline-outline"}
          title={page.notFound ? "Story not found" : "This story is taking a moment"}
          message={page.notFound ? "It may have been moved or taken down." : (page.error ?? undefined)}
          action={page.notFound ? undefined : <Button label="Try again" onPress={() => void page.refresh()} />}
        />
      </Screen>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: article.category?.name ?? "Story",
          headerRight: () => <IconButton icon="share-outline" label="Share this story" onPress={() => void shareStory(article)} />,
        }}
      />
      <Screen refreshControl={<RefreshControl refreshing={page.refreshing} onRefresh={() => void page.refresh()} tintColor={colors.accent} />}>
        <View style={styles.header}>
          <CategoryLabel article={article} />
          <TruthBadge label={article.truth_label} breaking={article.is_breaking} />
          <AppText variant="title" accessibilityRole="header">
            {article.title}
          </AppText>
          {article.excerpt ? (
            <AppText muted style={styles.excerpt}>
              {article.excerpt}
            </AppText>
          ) : null}
          <View style={[styles.byline, { borderColor: colors.border }]}>
            <AppText variant="bodyStrong">By {article.author.name}</AppText>
            <AppText variant="small" faint>
              {formatLongDate(article.published_at)} · {article.reading_minutes} min read
            </AppText>
          </View>
        </View>

        {article.cover ? (
          <View style={styles.cover}>
            <MediaImage media={article.cover} size="large" style={styles.coverImage} />
            {article.cover.caption || article.cover.credit ? (
              <AppText variant="small" faint>
                {article.cover.caption}
                {article.cover.credit ? ` Photo: ${article.cover.credit}` : ""}
              </AppText>
            ) : null}
          </View>
        ) : null}

        {article.truth_label === "developing" ? (
          <View style={[styles.developing, { backgroundColor: isDark ? palette.gula[900] : palette.gula[50] }]}>
            <AppText variant="small">
              <AppText variant="smallStrong">This story is developing. </AppText>
              It was published quickly because it matters now. Our verifiers are still checking the facts, and we will update it.
            </AppText>
          </View>
        ) : null}

        <RichText doc={article.body} />

        {article.corrections?.length ? (
          <Card style={{ backgroundColor: colors.surfaceMuted }}>
            <AppText variant="subheading" accessibilityRole="header">
              Corrections
            </AppText>
            {article.corrections.map((c, i) => (
              <AppText key={i} variant="small">
                <AppText variant="small" faint>
                  {formatDateTime(c.at)}:{" "}
                </AppText>
                {c.note}
              </AppText>
            ))}
          </Card>
        ) : null}

        {article.sources?.length ? (
          <View style={styles.block}>
            <AppText variant="subheading" accessibilityRole="header">
              Sources
            </AppText>
            {article.sources.map((s, i) => (
              <View key={i} style={styles.source}>
                <AppText variant="caps" faint>
                  {s.kind}
                </AppText>
                {s.url ? (
                  <Pressable onPress={() => void openLink(s.url as string)} accessibilityRole="link" style={styles.sourceLink}>
                    <AppText variant="smallStrong" color={colors.link} style={{ textDecorationLine: "underline" }}>
                      {s.label}
                    </AppText>
                    <Ionicons name="open-outline" size={14} color={colors.link} />
                  </Pressable>
                ) : (
                  <AppText variant="smallStrong">{s.label}</AppText>
                )}
              </View>
            ))}
          </View>
        ) : null}

        {article.tags?.length ? (
          <View style={styles.tags} accessibilityLabel="Topics">
            {article.tags.map((t) => (
              <View key={t.slug} style={[styles.tag, { backgroundColor: colors.surfaceMuted }]}>
                <AppText variant="small" muted>
                  #{t.name}
                </AppText>
              </View>
            ))}
          </View>
        ) : null}

        <View style={[styles.shareEnd, { borderColor: colors.border }]}>
          <AppText variant="subheading">Know someone who should see this?</AppText>
          <Button label="Share this story" icon="share-social-outline" tone="accent" onPress={() => void shareStory(article)} />
        </View>

        {page.data?.related.length ? (
          <View>
            <SectionTitle>More like this</SectionTitle>
            {page.data.related.map((r) => (
              <StoryRow key={r.slug} article={r} />
            ))}
          </View>
        ) : null}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  header: { gap: space.sm },
  excerpt: { fontSize: 18, lineHeight: 26 },
  byline: { borderTopWidth: 1, borderBottomWidth: 1, paddingVertical: space.sm, marginTop: space.xs },
  cover: { gap: space.xs },
  coverImage: { aspectRatio: 16 / 9, borderRadius: radius.card },
  developing: { borderLeftWidth: 4, borderLeftColor: palette.satay[500], borderRadius: radius.control, padding: space.md },
  block: { gap: space.sm },
  source: { gap: 2 },
  sourceLink: { flexDirection: "row", alignItems: "center", gap: 4 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  tag: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 4 },
  shareEnd: { borderTopWidth: 1, paddingTop: space.lg, gap: space.md },
});
