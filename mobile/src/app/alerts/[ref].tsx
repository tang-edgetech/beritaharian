import type { AlertDetail, AlertReactions as Reactions } from "@cendol/api-client";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { RefreshControl, ScrollView, Share, StyleSheet, View } from "react-native";
import { AlertReactions } from "@/components/alert-reactions";
import { AlertStateBadge, IncidentTypeChip, SeverityBadge } from "@/components/civic";
import { MapView } from "@/components/map/map-view";
import { MediaImage } from "@/components/media";
import { AppText, Button, Card, EmptyState, FormMessage, Loading, Screen } from "@/components/ui";
import { useLang, useT } from "@/i18n";
import { siteLink } from "@/lib/config";
import { formatDateTime } from "@/lib/format";
import { directionsUrl, openLink } from "@/lib/links";
import { radius, space, useColors } from "@/lib/theme";
import { useApi } from "@/lib/use-api";

/** One verified alert, in our team's words. */
export default function AlertScreen() {
  const { ref } = useLocalSearchParams<{ ref: string }>();
  const colors = useColors();
  const t = useT();
  const lang = useLang();
  const page = useApi<{ data: AlertDetail }>(ref ? `public/alerts/${encodeURIComponent(ref)}` : null);
  const alert = page.data?.data;
  // an answer from close by moves the end time
  const [answered, setAnswered] = useState<Reactions | null>(null);

  if (page.loading && !alert) return <Loading label={t("Loading the alert")} />;
  if (!alert) {
    return (
      <Screen>
        <EmptyState
          icon={page.notFound ? "document-outline" : "cloud-offline-outline"}
          title={page.notFound ? t("Alert not found") : t("This alert is taking a moment")}
          message={page.notFound ? t("It may have been taken down.") : (page.error ?? undefined)}
          action={page.notFound ? <Button label={t("See all alerts")} onPress={() => router.replace("/alerts")} /> : <Button label={t("Try again")} onPress={() => void page.refresh()} />}
        />
      </Screen>
    );
  }

  const photos = alert.photos.length ? alert.photos : alert.cover ? [alert.cover] : [];
  const endsAt = answered ? answered.expires_at : alert.expires_at;
  const link = siteLink(`/alerts/${encodeURIComponent(alert.ref)}`);

  return (
    <Screen refreshControl={<RefreshControl refreshing={page.refreshing} onRefresh={() => void page.refresh().then(() => setAnswered(null))} tintColor={colors.accent} />}>
      <View style={styles.badges}>
        <AlertStateBadge alert={alert} />
        <SeverityBadge severity={alert.severity} />
        <IncidentTypeChip type={alert.type} />
      </View>
      <AppText variant="title" accessibilityRole="header">
        {alert.title}
      </AppText>
      {alert.expired && alert.resolved_at ? (
        <FormMessage tone="warning">
          {t("Ended by itself on {date}, because nobody nearby confirmed it any more. Take care: we haven't checked that it's over.", { date: formatDateTime(alert.resolved_at, lang) })}
        </FormMessage>
      ) : null}
      <AppText>{alert.summary}</AppText>

      {photos.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          {photos.map((p) => (
            <MediaImage key={p.id} media={p} size="large" style={styles.photo} />
          ))}
        </ScrollView>
      ) : null}

      <AlertReactions alertRef={alert.ref} onChange={setAnswered} />

      <MapView
        label={t("Map showing where the alert is")}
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
          <AppText style={{ flex: 1 }}>{t("Happened {date}", { date: formatDateTime(alert.occurred_at, lang) })}</AppText>
        </View>
        {endsAt ? (
          <View style={styles.row}>
            <Ionicons name="hourglass-outline" size={18} color={colors.textMuted} />
            <AppText style={{ flex: 1 }}>{t("Ends {date} unless someone nearby says it's still there.", { date: formatDateTime(endsAt, lang) })}</AppText>
          </View>
        ) : null}
        {alert.resolved_at && !alert.expired ? (
          <View style={styles.row}>
            <Ionicons name="checkmark-circle-outline" size={18} color={colors.textMuted} />
            <AppText style={{ flex: 1 }}>{t("Resolved {date}", { date: formatDateTime(alert.resolved_at, lang) })}</AppText>
          </View>
        ) : null}
        <View style={styles.row}>
          <Ionicons name="person-outline" size={18} color={colors.textMuted} />
          <AppText style={{ flex: 1 }}>{t("Reported by {name}, checked by our team", { name: alert.reported_by })}</AppText>
        </View>
        <AppText variant="small" faint>
          {t("Last updated {date}", { date: formatDateTime(alert.updated_at, lang) })}
        </AppText>
      </Card>

      <View style={styles.actions}>
        <Button small tone="secondary" icon="navigate-outline" label={t("Directions")} onPress={() => void openLink(directionsUrl(alert.latitude, alert.longitude))} />
        <Button
          small
          tone="secondary"
          icon="share-social-outline"
          label={t("Share")}
          onPress={() => void Share.share({ title: alert.title, message: link ? `${alert.title} ${link}` : `${alert.title}: ${alert.summary}` }).catch(() => undefined)}
        />
        <Button small tone="accent" icon="megaphone-outline" label={t("Report something")} onPress={() => router.push("/report")} />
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
