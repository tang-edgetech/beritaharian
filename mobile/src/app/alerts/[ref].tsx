import type { AlertDetail } from "@cendol/api-client";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { RefreshControl, ScrollView, Share, StyleSheet, View } from "react-native";
import { AlertStateBadge, IncidentTypeChip, SeverityBadge } from "@/components/civic";
import { MapView } from "@/components/map/map-view";
import { MediaImage } from "@/components/media";
import { AppText, Button, Card, EmptyState, Loading, Screen } from "@/components/ui";
import { siteLink } from "@/lib/config";
import { formatDateTime } from "@/lib/format";
import { directionsUrl, openLink } from "@/lib/links";
import { radius, space, useColors } from "@/lib/theme";
import { useApi } from "@/lib/use-api";

/** One verified alert, in our team's words. */
export default function AlertScreen() {
  const { ref } = useLocalSearchParams<{ ref: string }>();
  const colors = useColors();
  const page = useApi<{ data: AlertDetail }>(ref ? `public/alerts/${encodeURIComponent(ref)}` : null);
  const alert = page.data?.data;

  if (page.loading && !alert) return <Loading label="Loading the alert" />;
  if (!alert) {
    return (
      <Screen>
        <EmptyState
          icon={page.notFound ? "document-outline" : "cloud-offline-outline"}
          title={page.notFound ? "Alert not found" : "This alert is taking a moment"}
          message={page.notFound ? "It may have been taken down." : (page.error ?? undefined)}
          action={page.notFound ? <Button label="See all alerts" onPress={() => router.replace("/alerts")} /> : <Button label="Try again" onPress={() => void page.refresh()} />}
        />
      </Screen>
    );
  }

  const photos = alert.photos.length ? alert.photos : alert.cover ? [alert.cover] : [];
  const link = siteLink(`/alerts/${encodeURIComponent(alert.ref)}`);

  return (
    <Screen refreshControl={<RefreshControl refreshing={page.refreshing} onRefresh={() => void page.refresh()} tintColor={colors.accent} />}>
      <View style={styles.badges}>
        <AlertStateBadge state={alert.state} />
        <SeverityBadge severity={alert.severity} />
        <IncidentTypeChip type={alert.type} />
      </View>
      <AppText variant="title" accessibilityRole="header">
        {alert.title}
      </AppText>
      <AppText>{alert.summary}</AppText>

      {photos.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          {photos.map((p) => (
            <MediaImage key={p.id} media={p} size="large" style={styles.photo} />
          ))}
        </ScrollView>
      ) : null}

      <MapView
        label="Map showing where the alert is"
        pins={[{ id: alert.ref, latitude: alert.latitude, longitude: alert.longitude, label: alert.title, tone: alert.state === "resolved" ? "santan" : (alert.type?.color ?? "satay") }]}
        center={{ latitude: alert.latitude, longitude: alert.longitude }}
        zoom={16}
        style={styles.map}
      />

      <Card>
        {alert.place || alert.area ? (
          <View style={styles.row}>
            <Ionicons name="location-outline" size={18} color={colors.textMuted} />
            <AppText style={{ flex: 1 }}>{[alert.place, alert.area?.name].filter(Boolean).join(" · ")}</AppText>
          </View>
        ) : null}
        <View style={styles.row}>
          <Ionicons name="time-outline" size={18} color={colors.textMuted} />
          <AppText style={{ flex: 1 }}>Happened {formatDateTime(alert.occurred_at)}</AppText>
        </View>
        {alert.resolved_at ? (
          <View style={styles.row}>
            <Ionicons name="checkmark-circle-outline" size={18} color={colors.textMuted} />
            <AppText style={{ flex: 1 }}>Resolved {formatDateTime(alert.resolved_at)}</AppText>
          </View>
        ) : null}
        <View style={styles.row}>
          <Ionicons name="person-outline" size={18} color={colors.textMuted} />
          <AppText style={{ flex: 1 }}>Reported by {alert.reported_by}, checked by our team</AppText>
        </View>
        <AppText variant="small" faint>
          Last updated {formatDateTime(alert.updated_at)}
        </AppText>
      </Card>

      <View style={styles.actions}>
        <Button small tone="secondary" icon="navigate-outline" label="Directions" onPress={() => void openLink(directionsUrl(alert.latitude, alert.longitude))} />
        <Button
          small
          tone="secondary"
          icon="share-social-outline"
          label="Share"
          onPress={() => void Share.share({ title: alert.title, message: link ? `${alert.title} ${link}` : `${alert.title}: ${alert.summary}` }).catch(() => undefined)}
        />
        <Button small tone="accent" icon="megaphone-outline" label="Report something" onPress={() => router.push("/report")} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  badges: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  photo: { width: 280, height: 180, borderRadius: radius.card },
  map: { height: 200, borderRadius: radius.card },
  row: { flexDirection: "row", gap: space.sm, alignItems: "flex-start" },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
});
