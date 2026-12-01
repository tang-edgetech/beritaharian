import type { PlaceCard, SectorRef, SponsoredItem } from "@cendol/api-client";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import type { ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ping } from "@/lib/api";
import { useLang, useT } from "@/i18n";
import { distanceLabel, ratingText } from "@/lib/format";
import { fonts, palette, radius, space, toneFor, useColors, useIsDark } from "@/lib/theme";
import { MediaImage } from "./media";
import { AppText } from "./ui";

/* Pieces for Peta Melaka: stars, open-now line, sector chip, place rows and sponsored cards. */

export const placeRoute = (slug: string) => `/places/${encodeURIComponent(slug)}`;

type McIcon = ComponentProps<typeof MaterialCommunityIcons>["name"];

/** The website stores lucide icon names; these are the closest Material Community icons. */
const ICONS: Record<string, McIcon> = {
  utensils: "silverware-fork-knife",
  "bed-double": "bed-outline",
  landmark: "bank-outline",
  "shopping-bag": "shopping-outline",
  stethoscope: "stethoscope",
  wrench: "wrench-outline",
  waves: "waves",
  "car-front": "car-outline",
  flame: "fire",
  construction: "traffic-cone",
  lamp: "lightbulb-outline",
  droplets: "water-outline",
  "trash-2": "trash-can-outline",
  "shield-alert": "shield-alert-outline",
  "paw-print": "paw",
  "circle-help": "help-circle-outline",
  siren: "alarm-light-outline",
  "triangle-alert": "alert-outline",
};

export function BrandIcon({ name, size = 16, color }: { name: string | null | undefined; size?: number; color: string }) {
  return <MaterialCommunityIcons name={ICONS[name ?? ""] ?? "map-marker-outline"} size={size} color={color} accessibilityElementsHidden importantForAccessibility="no" />;
}

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  const t = useT();
  const rounded = Math.round(value * 2) / 2;
  return (
    <View style={styles.stars} accessible accessibilityLabel={t("{rating} out of 5 stars", { rating: value.toFixed(1) })}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Ionicons key={n} name={rounded >= n ? "star" : rounded >= n - 0.5 ? "star-half" : "star-outline"} size={size} color={palette.marigold[400]} />
      ))}
    </View>
  );
}

export function OpenNowLine({ open, label }: { open: boolean | null; label: string | null }) {
  const isDark = useIsDark();
  const t = useT();
  if (open === null || !label) {
    return (
      <AppText variant="small" faint>
        {t("Hours not given")}
      </AppText>
    );
  }
  return (
    <AppText variant="smallStrong" color={open ? (isDark ? palette.pandan[300] : palette.pandan[700]) : isDark ? palette.satay[400] : palette.satay[700]}>
      {label}
    </AppText>
  );
}

export function SectorChip({ sector }: { sector: SectorRef | null }) {
  const isDark = useIsDark();
  if (!sector) return null;
  const tone = toneFor(sector.color, isDark);
  return (
    <View style={[styles.chip, { backgroundColor: tone.chip }]}>
      <BrandIcon name={sector.icon} size={13} color={tone.chipText} />
      <Text style={[styles.chipText, { color: tone.chipText }]}>{sector.name}</Text>
    </View>
  );
}

export function SupporterBadge() {
  const t = useT();
  return (
    <View style={[styles.chip, { backgroundColor: palette.pandan[100] }]} accessible accessibilityLabel={t("Supporting business. They pay for a plan; it never changes the order or the reviews.")}>
      <Ionicons name="heart" size={12} color={palette.pandan[800]} />
      <Text style={[styles.chipText, { color: palette.pandan[800] }]}>{t("Supporting business")}</Text>
    </View>
  );
}

/** The "Sponsored" label every paid card carries. */
export function SponsoredLabel() {
  const isDark = useIsDark();
  const t = useT();
  return (
    <View
      style={[styles.sponsored, { backgroundColor: isDark ? palette.marigold[400] : palette.gula[900] }]}
      accessible
      accessibilityLabel={t("Sponsored. Paid for by the business. Sponsored spots never change rankings or reviews.")}
    >
      <Text style={[styles.sponsoredText, { color: isDark ? palette.gula[900] : palette.coconut }]}>{t("Sponsored")}</Text>
    </View>
  );
}

/** One place in a list. */
export function PlaceRow({ place, selected, onPress }: { place: PlaceCard; selected?: boolean; onPress?: () => void }) {
  const colors = useColors();
  useLang(); // re-render ratings and distance when the language changes
  const distance = distanceLabel(place.distance_m);
  return (
    <Pressable
      onPress={onPress ?? (() => router.push(placeRoute(place.slug)))}
      accessibilityRole="link"
      accessibilityLabel={`${place.name}. ${ratingText(place.rating_avg, place.rating_count)}${distance ? `. ${distance}` : ""}`}
      style={({ pressed }) => [styles.row, { backgroundColor: colors.surface, borderColor: selected ? palette.pandan[500] : colors.border }, selected && styles.rowSelected, pressed && { opacity: 0.8 }]}
    >
      <MediaImage media={place.photo ?? place.logo} size="thumb" style={styles.rowImage} />
      <View style={styles.rowText}>
        <AppText variant="subheading" numberOfLines={2}>
          {place.name}
          {place.branch_label ? <Text style={{ color: colors.textMuted, fontFamily: fonts.body }}> · {place.branch_label}</Text> : null}
        </AppText>
        <View style={styles.inline}>
          {place.rating_count ? <Stars value={place.rating_avg} size={12} /> : null}
          <AppText variant="small" muted>
            {ratingText(place.rating_avg, place.rating_count)}
          </AppText>
        </View>
        <OpenNowLine open={place.open_now} label={place.hours_today} />
        <AppText variant="small" faint numberOfLines={1}>
          {[distance, place.area?.name ?? place.address].filter(Boolean).join(" · ")}
        </AppText>
        <View style={styles.inline}>
          <SectorChip sector={place.sector} />
          {place.is_supporter ? <SupporterBadge /> : null}
        </View>
      </View>
    </Pressable>
  );
}

/** A paid spot. Always labelled Sponsored and kept in its own box. Taps are counted like on the website. */
export function SponsoredCard({ item }: { item: SponsoredItem }) {
  const colors = useColors();
  const t = useT();
  return (
    <Pressable
      onPress={() => {
        ping(`public/sponsored/${encodeURIComponent(item.id)}/click`);
        router.push(placeRoute(item.place.slug));
      }}
      accessibilityRole="link"
      accessibilityLabel={`${t("Sponsored: {name}", { name: item.place.name })}${item.headline ? `. ${item.headline}` : ""}`}
      style={({ pressed }) => [styles.sponsoredCard, { backgroundColor: colors.surface, borderColor: colors.border }, pressed && { opacity: 0.8 }]}
    >
      <MediaImage media={item.place.cover} size="thumb" style={styles.rowImage} />
      <View style={styles.rowText}>
        <SponsoredLabel />
        <AppText variant="subheading" numberOfLines={2}>
          {item.place.name}
        </AppText>
        {item.headline ? (
          <AppText variant="small" muted numberOfLines={2}>
            {item.headline}
          </AppText>
        ) : null}
        <View style={styles.inline}>
          {item.place.rating_count ? <Stars value={item.place.rating_avg} size={12} /> : null}
          <AppText variant="small" faint>
            {[item.place.sector?.name, item.place.area?.name].filter(Boolean).join(" · ")}
          </AppText>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stars: { flexDirection: "row", gap: 1 },
  chip: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3 },
  chipText: { fontFamily: fonts.bodyBold, fontSize: 12 },
  sponsored: { alignSelf: "flex-start", borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  sponsoredText: { fontFamily: fonts.displayBlack, fontSize: 11, letterSpacing: 0.8, textTransform: "uppercase" },
  row: { flexDirection: "row", gap: space.md, padding: space.md, borderRadius: radius.card, borderWidth: 1 },
  rowSelected: { borderWidth: 2 },
  rowImage: { width: 84, height: 84, borderRadius: radius.control },
  rowText: { flex: 1, gap: 3 },
  inline: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 },
  sponsoredCard: { flexDirection: "row", gap: space.md, padding: space.md, borderRadius: radius.card, borderWidth: 1, borderStyle: "dashed" },
});
