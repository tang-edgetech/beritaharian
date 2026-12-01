import type { MyReport } from "@cendol/api-client";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { IncidentTypeChip, myReportRoute, ReportStatusPill } from "@/components/civic";
import { AppText, Button, EmptyState, FilterChip } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { session, useSession } from "@/lib/session";
import { palette, radius, space, useColors } from "@/lib/theme";
import { usePagedList } from "@/lib/use-paged-list";

const reportId = (r: MyReport) => r.ref;

type Filter = "" | "open" | "decided";
const FILTERS: { value: Filter; label: string }[] = [
  { value: "", label: "All" },
  { value: "open", label: "Open" },
  { value: "decided", label: "Decided" },
];

/** The reader's own reports, newest first. */
export default function MyReportsScreen() {
  const colors = useColors();
  const { token } = useSession();
  const [filter, setFilter] = useState<Filter>("");
  const list = usePagedList<MyReport>(token ? "me/reports" : null, { state: filter || undefined }, reportId);

  // load again when coming back from a report (it may have been withdrawn or answered)
  const firstFocus = useRef(true);
  const { refresh } = list;
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      void refresh();
    }, [refresh]),
  );

  if (!token) {
    return (
      <View style={[styles.fill, { backgroundColor: colors.background }]}>
        <EmptyState
          icon="lock-closed-outline"
          title="Sign in to see your reports"
          action={
            <Button
              label="Sign in"
              onPress={() => {
                session.rememberReturn("/my-reports");
                router.push("/sign-in");
              }}
            />
          }
        />
      </View>
    );
  }

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.list}
      data={list.items}
      keyExtractor={(r) => r.ref}
      refreshControl={
        <RefreshControl
          refreshing={list.refreshing}
          tintColor={colors.accent}
          onRefresh={() => void list.refresh()}
        />
      }
      ListHeaderComponent={
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {FILTERS.map((f) => (
            <FilterChip key={f.value} label={f.label} active={filter === f.value} onPress={() => setFilter(f.value)} />
          ))}
        </ScrollView>
      }
      renderItem={({ item }) => <ReportRow report={item} />}
      onEndReachedThreshold={0.4}
      onEndReached={() => {
        list.loadMore();
      }}
      ListEmptyComponent={
        list.loading ? undefined : list.error ? (
          <EmptyState icon="cloud-offline-outline" title="Your reports are taking a moment" message={list.error} action={<Button small label="Try again" onPress={() => void list.refresh()} />} />
        ) : (
          <EmptyState icon="megaphone-outline" title="No reports yet" message="Seen a flood, a fallen tree or a broken streetlight? Tell us about it." action={<Button label="Report something" onPress={() => router.navigate("/report")} />} />
        )
      }
      ListFooterComponent={list.loading || list.loadingMore ? <ActivityIndicator style={{ padding: space.lg }} color={colors.accent} /> : undefined}
    />
  );
}

function ReportRow({ report }: { report: MyReport }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={() => router.push(myReportRoute(report.ref))}
      accessibilityRole="link"
      accessibilityLabel={`${report.title}. ${report.status_label}${report.needs_reply ? ". Our team needs a reply from you" : ""}`}
      style={({ pressed }) => [styles.row, { backgroundColor: colors.surface, borderColor: report.needs_reply ? palette.marigold[400] : colors.border }, pressed && { opacity: 0.8 }]}
    >
      <View style={styles.inline}>
        <ReportStatusPill status={report.status} label={report.status_label} />
        <IncidentTypeChip type={report.type} />
      </View>
      <AppText variant="subheading">{report.title}</AppText>
      {report.needs_reply ? (
        <AppText variant="smallStrong" color={palette.marigold[700]}>
          Our team needs a little more from you
        </AppText>
      ) : null}
      <AppText variant="small" faint>
        {report.ref} · Sent {formatDate(report.created_at)}
        {report.area ? ` · ${report.area.name}` : ""}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: "center" },
  list: { padding: space.lg, gap: space.md, paddingBottom: space.xxl * 2 },
  filters: { gap: space.sm },
  row: { padding: space.lg, borderRadius: radius.card, borderWidth: 1, gap: space.xs },
  inline: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
});
