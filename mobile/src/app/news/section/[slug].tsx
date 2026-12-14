import type { NewsCategory, PublicBanner } from "@cendol/api-client";
import { Stack, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { BannerCards } from "@/components/banners";
import { StoryList } from "@/components/story-list";
import { AppText, FilterChip } from "@/components/ui";
import { useT } from "@/i18n";
import { space } from "@/lib/theme";
import { useApi } from "@/lib/use-api";

type Sort = "newest" | "popular";

/** One news section (Traffic, Food, Events…): its pinned promotions, then its stories, newest or most read first. */
export default function SectionScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const t = useT();
  const [sort, setSort] = useState<Sort>("newest");
  const categories = useApi<{ data: NewsCategory[] }>("public/categories");
  const banners = useApi<{ data: PublicBanner[] }>(slug ? "public/banners" : null, slug ? { section: slug } : undefined);
  const category = categories.data?.data.find((c) => c.slug === slug);
  const query = useMemo(() => (slug ? { category: slug, sort: sort === "newest" ? undefined : sort } : null), [slug, sort]);

  return (
    <>
      <Stack.Screen options={{ title: category?.name ?? t("News") }} />
      <StoryList
        query={query}
        empty={{ title: t("No stories here yet"), message: t("New stories in this section will show here.") }}
        header={
          <View style={styles.header}>
            {category?.description ? <AppText muted>{category.description}</AppText> : null}
            <BannerCards banners={banners.data?.data ?? []} title={t("Promotions")} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              <FilterChip label={t("Newest")} active={sort === "newest"} onPress={() => setSort("newest")} />
              <FilterChip label={t("Most read")} active={sort === "popular"} onPress={() => setSort("popular")} />
            </ScrollView>
          </View>
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  header: { gap: space.lg, marginBottom: space.sm },
  chips: { gap: space.sm },
});
