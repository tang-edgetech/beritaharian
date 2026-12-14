import type { PublicArticle, Query } from "@cendol/api-client";
import type { ReactElement } from "react";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { useT } from "@/i18n";
import { space, useColors } from "@/lib/theme";
import { usePagedList } from "@/lib/use-paged-list";
import { StoryRow } from "./news";
import { AppText, Button, EmptyState } from "./ui";

const articleId = (a: PublicArticle) => a.slug;

/**
 * Published stories for a query (a section, a topic, a search), newest first, loading more as you scroll.
 * Pass `query: null` to show nothing yet (e.g. an empty search box).
 */
export function StoryList({ query, header, empty }: { query: Query | null; header?: ReactElement; empty: { title: string; message?: string } }) {
  const t = useT();
  const colors = useColors();
  const list = usePagedList<PublicArticle>(query ? "public/articles" : null, query ?? {}, articleId);

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.list}
      data={list.items}
      keyExtractor={articleId}
      renderItem={({ item }) => <StoryRow article={item} />}
      extraData={t}
      keyboardShouldPersistTaps="handled"
      refreshControl={query ? <RefreshControl refreshing={list.refreshing} onRefresh={() => void list.refresh()} tintColor={colors.accent} /> : undefined}
      onEndReachedThreshold={0.5}
      onEndReached={() => {
        if (!list.error) list.loadMore();
      }}
      ListHeaderComponent={header}
      ListEmptyComponent={
        !query ? undefined : list.loading ? (
          <ActivityIndicator style={styles.spinner} color={colors.accent} />
        ) : list.error ? (
          <EmptyState icon="cloud-offline-outline" title={t("The news is taking a moment")} message={list.error} action={<Button label={t("Try again")} onPress={() => void list.refresh()} />} />
        ) : (
          <EmptyState icon="newspaper-outline" title={empty.title} message={empty.message} />
        )
      }
      ListFooterComponent={
        list.loadingMore ? (
          <ActivityIndicator style={styles.spinner} color={colors.accent} />
        ) : list.items.length && list.error ? (
          <View style={styles.footer}>
            <AppText variant="small" muted style={styles.center}>
              {list.error}
            </AppText>
            <Button small tone="secondary" label={t("Try again")} onPress={list.loadMore} />
          </View>
        ) : list.meta && list.items.length && list.meta.current_page >= list.meta.last_page ? (
          <AppText variant="small" faint style={styles.end}>
            {t("That's everything for now.")}
          </AppText>
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, paddingBottom: space.xxl * 2, flexGrow: 1 },
  spinner: { padding: space.xl },
  footer: { padding: space.xl, gap: space.md, alignItems: "center" },
  center: { textAlign: "center" },
  end: { textAlign: "center", padding: space.xl },
});
