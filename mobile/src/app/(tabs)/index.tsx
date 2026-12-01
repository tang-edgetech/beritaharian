import type { HomeData, HomeSection, PublicArticle, SponsoredItem } from "@cendol/api-client";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useCallback } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { LeadStory, StoryRow, articleRoute } from "@/components/news";
import { SponsoredCard } from "@/components/places";
import { AppText, Button, EmptyState, Loading, SectionTitle } from "@/components/ui";
import { useT } from "@/i18n";
import { fonts, palette, space, toneFor, useColors, useIsDark } from "@/lib/theme";
import { useApi } from "@/lib/use-api";
import { usePagedList } from "@/lib/use-paged-list";

const articleId = (a: PublicArticle) => a.slug;

/** The news feed: breaking strip, lead story, "Hari ini", a few stories per section, then every story, newest first. */
export default function NewsScreen() {
  const colors = useColors();
  const t = useT();
  const home = useApi<{ data: HomeData }>("public/home");
  const sponsored = useApi<{ data: SponsoredItem[] }>("public/sponsored", { slot: "home_top" });

  const latest = usePagedList<PublicArticle>("public/articles", {}, articleId);

  const refresh = useCallback(async () => {
    await Promise.all([home.refresh(), sponsored.refresh(), latest.refresh()]);
  }, [home, sponsored, latest]);

  const data = home.data?.data;

  if (home.loading && !data) return <Loading label={t("Loading today's news")} />;
  if (!data) {
    return (
      <View style={[styles.fill, { backgroundColor: colors.background }]}>
        <EmptyState icon="cloud-offline-outline" title={t("The news is taking a moment")} message={home.error ?? t("We couldn't load today's stories.")} action={<Button label={t("Try again")} onPress={() => void home.refresh()} />} />
      </View>
    );
  }

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.list}
      data={latest.items}
      keyExtractor={(a) => a.slug}
      renderItem={({ item }) => <StoryRow article={item} />}
      extraData={t}
      refreshControl={<RefreshControl refreshing={home.refreshing} onRefresh={() => void refresh()} tintColor={colors.accent} />}
      onEndReachedThreshold={0.5}
      onEndReached={() => {
        if (!latest.error) latest.loadMore();
      }}
      ListHeaderComponent={<FeedHeader home={data} sponsored={sponsored.data?.data ?? []} />}
      ListFooterComponent={
        latest.loading || latest.loadingMore ? (
          <ActivityIndicator style={{ padding: space.xl }} color={colors.accent} />
        ) : latest.error ? (
          <View style={styles.footer}>
            <AppText variant="small" muted style={{ textAlign: "center" }}>
              {latest.error}
            </AppText>
            <Button small tone="secondary" label={t("Try again")} onPress={() => (latest.items.length ? latest.loadMore() : void latest.refresh())} />
          </View>
        ) : latest.meta && latest.meta.current_page >= latest.meta.last_page && latest.items.length ? (
          <AppText variant="small" faint style={styles.end}>
            {t("That's everything for now.")}
          </AppText>
        ) : undefined
      }
    />
  );
}

function FeedHeader({ home, sponsored }: { home: HomeData; sponsored: SponsoredItem[] }) {
  const t = useT();
  return (
    <View style={styles.header}>
      {home.breaking.length ? <BreakingStrip articles={home.breaking} /> : null}
      {home.lead ? (
        <LeadStory article={home.lead} />
      ) : (
        <EmptyState title="Apa cerita, Melaka?" message={t("The first stories are being written and checked. Check back soon.")} />
      )}
      {home.today.length ? (
        <View>
          <SectionTitle>Hari ini</SectionTitle>
          {home.today.slice(0, 5).map((a, i) => (
            <StoryRow key={a.slug} article={a} rank={i + 1} />
          ))}
        </View>
      ) : null}
      {sponsored.length ? (
        <View style={styles.sponsoredBox} accessibilityLabel={t("Sponsored places")}>
          {sponsored.slice(0, 2).map((item) => (
            <SponsoredCard key={item.id} item={item} />
          ))}
        </View>
      ) : null}
      {home.sections
        .filter((s) => s.articles.length)
        .map((section) => (
          <Section key={section.category.slug} section={section} />
        ))}
      <SectionTitle>{t("Latest")}</SectionTitle>
    </View>
  );
}

function BreakingStrip({ articles }: { articles: PublicArticle[] }) {
  const t = useT();
  return (
    <View style={styles.breaking} accessibilityLabel={t("Breaking news")}>
      <View style={styles.breakingLabel}>
        <Ionicons name="flash" size={14} color={palette.white} />
        <Text style={styles.breakingLabelText}>{t("Breaking")}</Text>
      </View>
      {articles.map((a) => (
        <Pressable key={a.slug} onPress={() => router.push(articleRoute(a.slug))} accessibilityRole="link" accessibilityLabel={t("Breaking: {title}", { title: a.title })}>
          <Text style={styles.breakingTitle} numberOfLines={2}>
            {a.title}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function Section({ section }: { section: HomeSection }) {
  const isDark = useIsDark();
  const tone = toneFor(section.category.color, isDark);
  return (
    <View>
      <SectionTitle>
        <Text style={{ color: tone.dot }}>● </Text>
        {section.category.name}
      </SectionTitle>
      {section.articles.slice(0, 3).map((a) => (
        <StoryRow key={a.slug} article={a} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: "center" },
  list: { padding: space.lg, paddingBottom: space.xxl * 2 },
  header: { gap: space.xl, marginBottom: space.xs },
  breaking: { backgroundColor: palette.red[700], borderRadius: 16, padding: space.md, gap: space.sm },
  breakingLabel: { flexDirection: "row", alignItems: "center", gap: 6 },
  breakingLabelText: { color: palette.white, fontFamily: fonts.displayBlack, fontSize: 12, letterSpacing: 1.5, textTransform: "uppercase" },
  breakingTitle: { color: palette.white, fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 20 },
  sponsoredBox: { gap: space.sm },
  footer: { padding: space.xl, gap: space.md, alignItems: "center" },
  end: { textAlign: "center", padding: space.xl },
});
