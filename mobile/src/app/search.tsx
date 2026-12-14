import type { PlaceCard } from "@cendol/api-client";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, View } from "react-native";
import { PlaceRow, placeRoute } from "@/components/places";
import { StoryList } from "@/components/story-list";
import { AppText, Button, EmptyState, FilterChip, TextField } from "@/components/ui";
import { useT } from "@/i18n";
import { space, useColors } from "@/lib/theme";
import { usePagedList } from "@/lib/use-paged-list";

type Kind = "stories" | "places";
const placeId = (p: PlaceCard) => p.id;

/** Search stories and places, like the website's search page. Waits until you stop typing. */
export default function SearchScreen() {
  const t = useT();
  const [text, setText] = useState("");
  const [term, setTerm] = useState("");
  const [kind, setKind] = useState<Kind>("stories");

  useEffect(() => {
    const timer = setTimeout(() => setTerm(text.trim()), 400);
    return () => clearTimeout(timer);
  }, [text]);

  const ready = term.length >= 2;
  const storyQuery = useMemo(() => (ready ? { q: term } : null), [ready, term]);

  const header = (
    <View style={styles.header}>
      <TextField
        label={t("Search")}
        value={text}
        onChangeText={setText}
        placeholder={t("Stories, places, roads…")}
        autoFocus
        returnKeyType="search"
        onSubmitEditing={() => setTerm(text.trim())}
        autoCorrect={false}
        clearButtonMode="while-editing"
      />
      <View style={styles.chips}>
        <FilterChip label={t("Stories")} icon="newspaper-outline" active={kind === "stories"} onPress={() => setKind("stories")} />
        <FilterChip label={t("Places")} icon="storefront-outline" active={kind === "places"} onPress={() => setKind("places")} />
      </View>
      {!ready ? (
        <AppText variant="small" muted>
          {t("Type at least 2 letters.")}
        </AppText>
      ) : null}
    </View>
  );

  return kind === "stories" ? (
    <StoryList query={storyQuery} header={header} empty={{ title: t("No stories found"), message: t("Try other words, or fewer of them.") }} />
  ) : (
    <PlaceResults term={ready ? term : null} header={header} />
  );
}

function PlaceResults({ term, header }: { term: string | null; header: React.ReactElement }) {
  const t = useT();
  const colors = useColors();
  const list = usePagedList<PlaceCard>(term ? "public/places" : null, { q: term ?? undefined, per_page: 20 }, placeId);

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.list}
      data={list.items}
      keyExtractor={placeId}
      renderItem={({ item }) => <PlaceRow place={item} onPress={() => router.push(placeRoute(item.slug))} />}
      ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
      keyboardShouldPersistTaps="handled"
      onEndReachedThreshold={0.5}
      onEndReached={() => {
        if (!list.error) list.loadMore();
      }}
      ListHeaderComponent={header}
      ListEmptyComponent={
        !term ? undefined : list.loading ? (
          <ActivityIndicator style={styles.spinner} color={colors.accent} />
        ) : list.error ? (
          <EmptyState icon="cloud-offline-outline" title={t("Places are taking a moment")} message={list.error} action={<Button label={t("Try again")} onPress={() => void list.refresh()} />} />
        ) : (
          <EmptyState icon="storefront-outline" title={t("No places found")} message={t("Try other words, or fewer of them.")} />
        )
      }
      ListFooterComponent={list.loadingMore ? <ActivityIndicator style={styles.spinner} color={colors.accent} /> : undefined}
    />
  );
}

const styles = StyleSheet.create({
  header: { gap: space.md, marginBottom: space.md },
  chips: { flexDirection: "row", gap: space.sm },
  list: { padding: space.lg, paddingBottom: space.xxl * 2, flexGrow: 1 },
  spinner: { padding: space.xl },
});
