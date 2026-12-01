import type { AlertCard, AlertPin } from "@cendol/api-client";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, View } from "react-native";
import { AlertRow, alertRoute } from "@/components/civic";
import { MapView } from "@/components/map/map-view";
import type { MapPinData } from "@/components/map/map-types";
import { AppText, Button, EmptyState, FilterChip, FormMessage } from "@/components/ui";
import { locateMe, type Point } from "@/lib/location";
import { space, useColors } from "@/lib/theme";
import { useApi } from "@/lib/use-api";
import { usePagedList } from "@/lib/use-paged-list";

const alertId = (a: AlertCard) => a.ref;

/** Verified alerts: pins on a map and a list, active or resolved, nearest first on request. */
export default function AlertsScreen() {
  const colors = useColors();
  const [state, setState] = useState<"active" | "resolved">("active");
  const [me, setMe] = useState<Point | null>(null);
  const [focus, setFocus] = useState<(Point & { zoom?: number; at: number }) | null>(null);
  const [locateError, setLocateError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const pinQuery = useMemo(() => ({ state }), [state]);
  const pins = useApi<{ data: AlertPin[] }>("public/alerts/pins", pinQuery);

  // "near me": the position goes only into this API query, never into a link
  const list = usePagedList<AlertCard>(
    "public/alerts",
    { state, per_page: 20, ...(me ? { sort: "distance", lat: me.latitude.toFixed(5), lng: me.longitude.toFixed(5) } : {}) },
    alertId,
  );

  const mapPins = useMemo<MapPinData[]>(
    () => (pins.data?.data ?? []).map((p) => ({ id: p.ref, latitude: p.latitude, longitude: p.longitude, label: p.state === "resolved" ? `${p.title} (resolved)` : p.title, tone: p.state === "resolved" ? "santan" : (p.color ?? "satay") })),
    [pins.data],
  );

  async function toggleNearMe() {
    if (me) {
      setMe(null);
      return;
    }
    setLocating(true);
    setLocateError(null);
    const result = await locateMe();
    setLocating(false);
    if (!result.ok) {
      setLocateError(result.message);
      return;
    }
    setMe(result.point);
    setFocus({ ...result.point, zoom: 14, at: Date.now() });
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <MapView label="Map of alerts in Melaka" pins={mapPins} onSelect={(ref) => router.push(alertRoute(ref))} userLocation={me} focus={focus} fitToPins={!me} style={styles.map} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters} style={styles.filterBar}>
        <FilterChip label="Active" active={state === "active"} onPress={() => setState("active")} />
        <FilterChip label="Resolved" active={state === "resolved"} onPress={() => setState("resolved")} />
        <FilterChip label={locating ? "Finding you…" : "Near me"} icon="locate" active={Boolean(me)} onPress={() => void toggleNearMe()} />
        <FilterChip label="Report something" icon="megaphone-outline" active={false} onPress={() => router.push("/report")} />
      </ScrollView>
      {locateError ? (
        <View style={styles.padded}>
          <FormMessage>{locateError}</FormMessage>
        </View>
      ) : null}
      <FlatList
        data={list.items}
        keyExtractor={(a) => a.ref}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => <AlertRow alert={item} />}
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          list.loadMore();
        }}
        ListHeaderComponent={
          list.meta ? (
            <AppText variant="small" muted>
              {list.meta.total} {state} {list.meta.total === 1 ? "alert" : "alerts"}
              {me ? ", nearest first" : ""}
            </AppText>
          ) : undefined
        }
        ListEmptyComponent={
          list.loading ? undefined : list.error ? (
            <EmptyState icon="cloud-offline-outline" title="Alerts are taking a moment" message={list.error} action={<Button small label="Try again" onPress={() => void list.refresh()} />} />
          ) : (
            <EmptyState icon="sunny-outline" title={state === "active" ? "All quiet right now" : "No resolved alerts yet"} message="Verified alerts from readers' reports show up here." />
          )
        }
        ListFooterComponent={list.loading || list.loadingMore ? <ActivityIndicator style={{ padding: space.lg }} color={colors.accent} /> : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  map: { height: "38%", minHeight: 200 },
  filterBar: { flexGrow: 0, flexShrink: 0 },
  filters: { paddingHorizontal: space.lg, paddingVertical: space.sm, gap: space.sm },
  padded: { paddingHorizontal: space.lg },
  list: { padding: space.lg, paddingTop: space.xs, gap: space.md, paddingBottom: space.xxl * 2 },
});
