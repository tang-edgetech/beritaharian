import type { PlaceCard, PlacePin, Sector } from "@cendol/api-client";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { MapView } from "@/components/map/map-view";
import type { MapPinData } from "@/components/map/map-types";
import { PlaceRow, placeRoute, Stars } from "@/components/places";
import { AppText, Button, EmptyState, FilterChip, FormMessage, IconButton } from "@/components/ui";
import { ratingText } from "@/lib/format";
import { locateMe, type Point } from "@/lib/location";
import { radius, space, useColors } from "@/lib/theme";
import { useApi } from "@/lib/use-api";
import { usePagedList } from "@/lib/use-paged-list";

const placeId = (p: PlaceCard) => p.id;

/**
 * Peta Melaka, phone layout: the map on the top half and a sheet of places below that can be pulled up.
 * Sector filter, "Near me" (nearest first) and a card for the chosen pin. Alerts are one tap away.
 */
export default function MapScreen() {
  const colors = useColors();
  const [sector, setSector] = useState<string | null>(null);
  const [me, setMe] = useState<Point | null>(null);
  const [focus, setFocus] = useState<(Point & { zoom?: number; at: number }) | null>(null);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  const sectors = useApi<{ data: Sector[] }>("public/sectors");
  const pinsQuery = useMemo(() => ({ sector: sector ?? undefined }), [sector]);
  const pins = useApi<{ data: PlacePin[] }>("public/places/pins", pinsQuery);

  // "near me" sorts by distance; the position goes only into this API query, like the website (never into a link)
  const places = usePagedList<PlaceCard>(
    "public/places",
    { sector: sector ?? undefined, per_page: 20, ...(me ? { sort: "distance", lat: me.latitude.toFixed(5), lng: me.longitude.toFixed(5) } : {}) },
    placeId,
  );

  const mapPins = useMemo<MapPinData[]>(() => (pins.data?.data ?? []).map((p) => ({ id: p.id, latitude: p.latitude, longitude: p.longitude, label: p.name, tone: p.color })), [pins.data]);
  const selected = pins.data?.data.find((p) => p.id === selectedId) ?? null;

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
    setFocus({ ...result.point, zoom: 15, at: Date.now() });
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {expanded ? null : (
        <View style={styles.mapHolder}>
          <MapView label="Map of places in Melaka" pins={mapPins} selectedId={selectedId} onSelect={setSelectedId} userLocation={me} focus={focus} style={styles.map} />
          {selected ? <PinCard pin={selected} onClose={() => setSelectedId(null)} /> : null}
        </View>
      )}

      <View style={[styles.sheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <Pressable
          onPress={() => setExpanded((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={expanded ? "Show the map again" : "Make the list bigger"}
          style={styles.handleHit}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
        </Pressable>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterBar} contentContainerStyle={styles.filters}>
          <FilterChip label={locating ? "Finding you…" : "Near me"} icon="locate" active={Boolean(me)} onPress={() => void toggleNearMe()} />
          <FilterChip label="Alerts" icon="warning-outline" active={false} onPress={() => router.push("/alerts")} />
          <FilterChip label="All places" active={sector === null} onPress={() => setSector(null)} />
          {(sectors.data?.data ?? []).map((s) => (
            <FilterChip key={s.slug} label={s.name} active={sector === s.slug} onPress={() => setSector(sector === s.slug ? null : s.slug)} />
          ))}
        </ScrollView>
        {locateError ? (
          <View style={styles.padded}>
            <FormMessage>{locateError}</FormMessage>
          </View>
        ) : null}

        <FlatList
          data={places.items}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => <PlaceRow place={item} selected={item.id === selectedId} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            places.loadMore();
          }}
          ListHeaderComponent={
            places.meta ? (
              <AppText variant="small" muted>
                {places.meta.total} {places.meta.total === 1 ? "place" : "places"}
                {me ? ", nearest first" : ""}
              </AppText>
            ) : undefined
          }
          ListEmptyComponent={
            places.loading ? undefined : places.error ? (
              <EmptyState icon="cloud-offline-outline" title="Places are taking a moment" message={places.error} action={<Button small label="Try again" onPress={() => void places.refresh()} />} />
            ) : (
              <EmptyState icon="storefront-outline" title="No places here yet" message="Try another sector, or all places." />
            )
          }
          ListFooterComponent={places.loading || places.loadingMore ? <ActivityIndicator style={{ padding: space.lg }} color={colors.accent} /> : undefined}
        />
      </View>
    </View>
  );
}

/** The card for the chosen pin, floating over the bottom of the map. */
function PinCard({ pin, onClose }: { pin: PlacePin; onClose: () => void }) {
  const colors = useColors();
  return (
    <View style={[styles.pinCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Pressable style={{ flex: 1, gap: 2 }} onPress={() => router.push(placeRoute(pin.slug))} accessibilityRole="link" accessibilityLabel={`Open ${pin.name}`}>
        <AppText variant="subheading" numberOfLines={1}>
          {pin.name}
        </AppText>
        <View style={styles.inline}>
          {pin.rating_avg ? <Stars value={pin.rating_avg} size={12} /> : null}
          <AppText variant="small" muted>
            {pin.rating_avg ? pin.rating_avg.toFixed(1) : ratingText(0, 0)}
          </AppText>
        </View>
      </Pressable>
      <Button small tone="accent" label="Open" onPress={() => router.push(placeRoute(pin.slug))} />
      <IconButton icon="close" label="Close this card" size={34} onPress={onClose} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  mapHolder: { height: "45%", minHeight: 220 },
  map: { flex: 1 },
  sheet: { flex: 1, marginTop: -16, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderTopWidth: 1, overflow: "hidden" },
  handleHit: { alignItems: "center", paddingVertical: 8 },
  handle: { width: 44, height: 5, borderRadius: 3 },
  filterBar: { flexGrow: 0, flexShrink: 0 },
  filters: { paddingHorizontal: space.lg, gap: space.sm, paddingBottom: space.sm },
  padded: { paddingHorizontal: space.lg, paddingBottom: space.sm },
  list: { padding: space.lg, paddingTop: space.xs, gap: space.md, paddingBottom: space.xxl * 2 },
  pinCard: { position: "absolute", left: space.md, right: space.md, bottom: 24, flexDirection: "row", alignItems: "center", gap: space.sm, padding: space.md, borderRadius: radius.card, borderWidth: 1, elevation: 4, shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  inline: { flexDirection: "row", alignItems: "center", gap: 6 },
});
