import type { AlertCard, IncidentSeverity, IncidentStatus, IncidentTypeRef } from "@cendol/api-client";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { alertStateLook, distanceLabel, formatDate, reportStatusTone, SEVERITY, timeAgo } from "@/lib/format";
import { useLang, useT } from "@/i18n";
import { openLink } from "@/lib/links";
import { fonts, palette, radius, space, toneFor, useColors, useIsDark } from "@/lib/theme";
import { MediaImage } from "./media";
import { BrandIcon } from "./places";
import { AppText, Chip } from "./ui";

/* Pieces shared by the alert list, alert page, report form and "My reports", like web/src/components/civic/alert-bits.tsx. */

export const alertRoute = (ref: string) => `/alerts/${encodeURIComponent(ref)}`;
export const myReportRoute = (ref: string) => `/my-reports/${encodeURIComponent(ref)}`;

export function IncidentTypeChip({ type }: { type: IncidentTypeRef | null }) {
  const isDark = useIsDark();
  if (!type) return null;
  const tone = toneFor(type.color, isDark);
  return (
    <View style={[styles.chip, { backgroundColor: tone.chip }]}>
      <BrandIcon name={type.icon} size={13} color={tone.chipText} />
      <Text style={[styles.chipText, { color: tone.chipText }]}>{type.name}</Text>
    </View>
  );
}

export function SeverityBadge({ severity }: { severity: IncidentSeverity }) {
  const t = useT();
  const s = SEVERITY[severity] ?? SEVERITY.medium;
  return <Chip label={t("{level} severity", { level: t(s.label) })} bg={s.bg} fg={s.fg} />;
}

export function AlertStateBadge({ alert }: { alert: Pick<AlertCard, "state" | "expired"> }) {
  const t = useT();
  const s = alertStateLook(alert);
  return <Chip label={t(s.label)} bg={s.bg} fg={s.fg} icon={alert.state === "active" ? "ellipse" : alert.expired ? "hourglass-outline" : "checkmark"} />;
}

export function ReportStatusPill({ status, label }: { status: IncidentStatus; label: string }) {
  const tone = reportStatusTone(status);
  return <Chip label={label} bg={tone.bg} fg={tone.fg} />;
}

/** "In an emergency, call 999 first." Shown on every report screen. */
export function EmergencyBanner() {
  const t = useT();
  // 999 is shown in bold, so the sentence is split around it
  const [before, after = ""] = t("In an emergency, call {number} first. Reports here are checked by our team and are not seen by the police or fire brigade straight away.").split("{number}");
  return (
    <Pressable onPress={() => void openLink("tel:999")} accessibilityRole="button" accessibilityLabel={t("In an emergency, call 999 first. Tap to call 999.")} style={styles.emergency}>
      <Ionicons name="call" size={18} color={palette.white} />
      <Text style={styles.emergencyText}>
        {before}
        <Text style={styles.emergencyStrong}>999</Text>
        {after}
      </Text>
    </Pressable>
  );
}

/** One alert in a list. */
export function AlertRow({ alert, selected }: { alert: AlertCard; selected?: boolean }) {
  const colors = useColors();
  const t = useT();
  useLang();
  const distance = distanceLabel(alert.distance_m);
  const resolved = alert.state === "resolved";
  const when = !resolved || !alert.resolved_at ? timeAgo(alert.published_at) : alert.expired ? t("Ended {date}", { date: formatDate(alert.resolved_at) }) : t("Resolved {date}", { date: formatDate(alert.resolved_at) });
  return (
    <Pressable
      onPress={() => router.push(alertRoute(alert.ref))}
      accessibilityRole="link"
      accessibilityLabel={`${alert.title}. ${t(alertStateLook(alert).label)}${distance ? `. ${distance}` : ""}`}
      style={({ pressed }) => [styles.row, { backgroundColor: colors.surface, borderColor: selected ? palette.pandan[500] : colors.border }, selected && { borderWidth: 2 }, pressed && { opacity: 0.8 }]}
    >
      <MediaImage media={alert.cover} size="thumb" style={[styles.rowImage, resolved && { opacity: 0.6 }]} />
      <View style={styles.rowText}>
        <View style={styles.inline}>
          <AlertStateBadge alert={alert} />
          <IncidentTypeChip type={alert.type} />
        </View>
        <AppText variant="subheading" numberOfLines={2}>
          {alert.title}
        </AppText>
        <AppText variant="small" muted numberOfLines={2}>
          {alert.summary}
        </AppText>
        <AppText variant="small" faint numberOfLines={1}>
          {[distance, alert.place ?? alert.area?.name, when].filter(Boolean).join(" · ")}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3 },
  chipText: { fontFamily: fonts.bodyBold, fontSize: 12 },
  emergency: { flexDirection: "row", gap: space.md, alignItems: "flex-start", backgroundColor: palette.red[700], borderRadius: radius.control + 2, padding: space.md },
  emergencyText: { flex: 1, color: palette.white, fontFamily: fonts.bodySemibold, fontSize: 14, lineHeight: 20 },
  emergencyStrong: { fontFamily: fonts.displayBlack, textDecorationLine: "underline" },
  row: { flexDirection: "row", gap: space.md, padding: space.md, borderRadius: radius.card, borderWidth: 1 },
  rowImage: { width: 72, height: 72, borderRadius: radius.control },
  rowText: { flex: 1, gap: 4 },
  inline: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 },
});
