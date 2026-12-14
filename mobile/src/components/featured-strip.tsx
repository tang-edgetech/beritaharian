import type { FeaturedStripPlace } from "@cendol/api-client";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useT } from "@/i18n";
import { siteLink } from "@/lib/config";
import { openLink } from "@/lib/links";
import { palette, radius, space, useColors, useIsDark } from "@/lib/theme";
import { useApi } from "@/lib/use-api";
import { MediaImage } from "./media";
import { placeRoute, SectorChip, Stars } from "./places";
import { AppText } from "./ui";

/**
 * The labelled Featured strip, as on the website: businesses on the Premium and Signature plans, in their own box.
 * It never changes the order of normal lists, search or the map.
 */
export function FeaturedStrip({ sector }: { sector?: string | null }) {
  const t = useT();
  const colors = useColors();
  const isDark = useIsDark();
  const featured = useApi<{ data: FeaturedStripPlace[] }>("public/places/featured", sector ? { sector } : undefined);
  const places = (featured.data?.data ?? []).slice(0, 8);
  if (!places.length) return null;

  return (
    <View
      style={[styles.box, { backgroundColor: isDark ? palette.gula[950] : palette.marigold[50], borderColor: isDark ? palette.gula[800] : palette.marigold[300] }]}
      accessibilityLabel={t("Featured places")}
    >
      <View style={styles.header}>
        <Ionicons name="sparkles" size={18} color={isDark ? palette.marigold[300] : palette.marigold[600]} />
        <AppText variant="subheading" accessibilityRole="header">
          {t("Featured")}
        </AppText>
      </View>
      <AppText variant="small" muted>
        {t("Paid feature. Normal lists stay fair.")}
      </AppText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.list}>
        {places.map((place) => {
          const media = place.photo ?? place.logo;
          const site = place.has_website ? siteLink(`/site/${encodeURIComponent(place.slug)}`) : null;
          return (
            <View key={place.slug} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Pressable onPress={() => router.push(placeRoute(place.slug))} accessibilityRole="link" accessibilityLabel={place.name} style={({ pressed }) => [styles.cardMain, pressed && styles.pressed]}>
                <MediaImage media={media} size="card" style={styles.image} />
                <View style={styles.cardText}>
                  <SectorChip sector={place.sector} />
                  <AppText variant="bodyStrong" numberOfLines={2}>
                    {place.name}
                  </AppText>
                  <View style={styles.meta}>
                    {place.rating_count && place.rating_avg ? (
                      <>
                        <Stars value={place.rating_avg} size={12} />
                        <AppText variant="small">{place.rating_avg.toFixed(1)}</AppText>
                      </>
                    ) : null}
                    {place.area ? (
                      <AppText variant="small" muted numberOfLines={1}>
                        {place.area}
                      </AppText>
                    ) : null}
                  </View>
                </View>
              </Pressable>
              {site ? (
                <Pressable
                  onPress={() => void openLink(site)}
                  accessibilityRole="link"
                  accessibilityLabel={t("Visit {name}'s website", { name: place.name })}
                  style={({ pressed }) => [styles.website, pressed && styles.pressed]}
                >
                  <Ionicons name="globe-outline" size={14} color={colors.link} />
                  <AppText variant="small" color={colors.link}>
                    {t("Visit website")}
                  </AppText>
                </Pressable>
              ) : null}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: 24, padding: space.lg, gap: space.sm },
  header: { flexDirection: "row", alignItems: "center", gap: space.sm },
  list: { gap: space.md, paddingTop: space.xs, paddingRight: space.sm },
  card: { width: 210, borderRadius: radius.card, borderWidth: StyleSheet.hairlineWidth, overflow: "hidden" },
  cardMain: { flex: 1 },
  image: { aspectRatio: 16 / 10 },
  cardText: { padding: space.md, gap: 4 },
  meta: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 },
  website: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: space.md, paddingBottom: space.md },
  pressed: { opacity: 0.8 },
});
