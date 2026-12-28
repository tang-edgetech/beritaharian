import type { AlertCard, AlertPin } from "@cendol/api-client";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, View } from "react-native";
import { AlertRow, alertRoute } from "@/components/civic";
import { MapView } from "@/components/map/map-view";
import type { MapPinData } from "@/components/map/map-types";
import { AppText, Button, EmptyState, FilterChip, FormMessage } from "@/components/ui";
import { plural, useT } from "@/i18n";
import { lookAround } from "@/lib/alert-check-in";
import { locateMe, type Point } from "@/lib/location";
import { space, useColors } from "@/lib/theme";
import { useApi } from "@/lib/use-api";
import { usePagedList } from "@/lib/use-paged-list";

const alertId = (a: AlertCard) => a.ref;

/** Verified alerts: pins on a map and a list, active or ended, nearest first on request. "Ended" is both resolved by our team and ended by itself. */
export default function AlertsScreen() {
  const colors = useColors();
  const t = useT();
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
    () => (pins.data?.data ?? []).map((p) => ({ id: p.ref, latitude: p.latitude, longitude: p.longitude, label: p.state === "resolved" ? t("{title} (ended)", { title: p.title }) : p.title, tone: p.state === "resolved" ? "santan" : (p.color ?? "satay") })),
    [pins.data, t],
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
      <MapView label={t("Map of alerts in Melaka")} pins={mapPins} onSelect={(ref) => router.push(alertRoute(ref))} userLocation={me} focus={focus} fitToPins={!me} style={styles.map} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters} style={styles.filterBar}>
        <FilterChip label={t("Active")} active={state === "active"} onPress={() => setState("active")} />
        <FilterChip label={t("Ended")} active={state === "resolved"} onPress={() => setState("resolved")} />
        <FilterChip label={locating ? t("Finding you…") : t("Near me")} icon="locate" active={Boolean(me)} onPress={() => void toggleNearMe()} />
        <FilterChip label={t("Report something")} icon="megaphone-outline" active={false} onPress={() => router.push("/report")} />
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
        extraData={t}
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          list.loadMore();
        }}
        ListHeaderComponent={
          list.meta ? (
            <View style={styles.listHeader}>
              <AppText variant="small" muted style={{ flex: 1 }}>
                {(() => {
                  const count =
                    state === "active" ? plural(t, list.meta.total, "{count} active alert", "{count} active alerts") : plural(t, list.meta.total, "{count} ended alert", "{count} ended alerts");
                  return me ? t("{list}, nearest first", { list: count }) : count;
                })()}
              </AppText>
              {state === "active" && list.meta.total ? (
                <Button small tone="secondary" icon="hand-left-outline" label={t("I'm Nearby")} accessibilityHint={t("Tell us if an alert near you is still happening")} onPress={() => void lookAround(true)} />
              ) : null}
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          list.loading ? undefined : list.error ? (
            <EmptyState icon="cloud-offline-outline" title={t("Alerts are taking a moment")} message={list.error} action={<Button small label={t("Try again")} onPress={() => void list.refresh()} />} />
          ) : (
            <EmptyState icon="sunny-outline" title={state === "active" ? t("All quiet right now") : t("No ended alerts yet")} message={t("Verified alerts from readers' reports show up here.")} />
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
  listHeader: { flexDirection: "row", alignItems: "center", gap: space.md },
  padded: { paddingHorizontal: space.lg },
  list: { padding: space.lg, paddingTop: space.xs, gap: space.md, paddingBottom: space.xxl * 2 },
});
