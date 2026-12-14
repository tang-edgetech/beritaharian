import type { HomeData, HomeSection, PublicArticle, PublicBanner, SponsoredItem } from "@cendol/api-client";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useCallback } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { BannerCards, BannerSlider } from "@/components/banners";
import { FeaturedStrip } from "@/components/featured-strip";
import { LeadStory, StoryRow, articleRoute, sectionRoute } from "@/components/news";
import { SponsoredCard } from "@/components/places";
import { AppText, Button, EmptyState, FilterChip, Loading, SectionTitle, TextLink } from "@/components/ui";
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
  const banners = useApi<{ data: PublicBanner[] }>("public/banners");

  const latest = usePagedList<PublicArticle>("public/articles", {}, articleId);

  const refresh = useCallback(async () => {
    await Promise.all([home.refresh(), sponsored.refresh(), banners.refresh(), latest.refresh()]);
  }, [home, sponsored, banners, latest]);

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
      ListHeaderComponent={<FeedHeader home={data} sponsored={sponsored.data?.data ?? []} banners={banners.data?.data ?? []} />}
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

function FeedHeader({ home, sponsored, banners }: { home: HomeData; sponsored: SponsoredItem[]; banners: PublicBanner[] }) {
  const t = useT();
  const premium = banners.filter((b) => b.level === "premium");
  const standard = banners.filter((b) => b.level === "standard");
  const basic = banners.filter((b) => b.level === "basic");
  return (
    <View style={styles.header}>
      {home.breaking.length ? <BreakingStrip articles={home.breaking} /> : null}
      <SectionChips sections={home.sections.map((s) => s.category)} />
      <BannerSlider banners={premium} />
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
      <BannerCards banners={standard} title={t("Featured offers")} />
      {sponsored.length ? (
        <View style={styles.sponsoredBox} accessibilityLabel={t("Sponsored places")}>
          {sponsored.slice(0, 2).map((item) => (
            <SponsoredCard key={item.id} item={item} />
          ))}
        </View>
      ) : null}
      <FeaturedStrip />
      {home.sections
        .filter((s) => s.articles.length)
        .map((section) => (
          <Section key={section.category.slug} section={section} />
        ))}
      <BannerCards banners={basic} title={t("Promotions")} />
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
  const t = useT();
  const tone = toneFor(section.category.color, isDark);
  return (
    <View>
      <SectionTitle action={<TextLink label={t("See all")} onPress={() => router.push(sectionRoute(section.category.slug))} />}>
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
  chips: { gap: space.sm },
  footer: { padding: space.xl, gap: space.md, alignItems: "center" },
  end: { textAlign: "center", padding: space.xl },
});

/** Every news section one tap away, as a row of chips you can swipe. */
function SectionChips({ sections }: { sections: HomeSection["category"][] }) {
  const t = useT();
  if (!sections.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} accessibilityLabel={t("News sections")}>
      <FilterChip label={t("Alerts")} icon="warning-outline" active={false} onPress={() => router.push("/alerts")} />
      {sections.map((c) => (
        <FilterChip key={c.slug} label={c.name} active={false} onPress={() => router.push(sectionRoute(c.slug))} />
      ))}
    </ScrollView>
  );
}
