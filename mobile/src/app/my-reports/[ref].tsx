import type { MyReportDetail, MyReportFile, MyReportTimelineItem } from "@cendol/api-client";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, RefreshControl, StyleSheet, View } from "react-native";
import { alertRoute, IncidentTypeChip, ReportStatusPill } from "@/components/civic";
import { EvidencePicker, filesError } from "@/components/evidence-picker";
import { MapView } from "@/components/map/map-view";
import { AppText, Button, Card, EmptyState, FormMessage, Loading, Screen, TextField } from "@/components/ui";
import { api, errorMessage, fieldErrors, uploadForm, type LocalFile } from "@/lib/api";
import { confirmAction } from "@/lib/dialogs";
import { fileSize, formatDateTime, reportStep } from "@/lib/format";
import { session, useSession } from "@/lib/session";
import { palette, radius, space, useColors, useIsDark } from "@/lib/theme";
import { useApi } from "@/lib/use-api";

const STEPS = ["Sent", "Being checked", "Decided"];

/** One of the reader's own reports: where it stands, the conversation with the team, reply and withdraw. */
export default function MyReportScreen() {
  const { ref } = useLocalSearchParams<{ ref: string }>();
  const { token } = useSession();
  const colors = useColors();
  const isDark = useIsDark();
  const page = useApi<{ data: MyReportDetail }>(token && ref ? `me/reports/${encodeURIComponent(ref)}` : null);
  const settings = useApi<{ data: { reports?: { max_files?: number; max_file_mb?: number } } }>("settings/public");
  const [override, setOverride] = useState<MyReportDetail | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);
  const report = override && override.updated_at >= (page.data?.data.updated_at ?? "") ? override : page.data?.data;
  const limits = { maxFiles: settings.data?.data.reports?.max_files ?? 6, maxFileMb: settings.data?.data.reports?.max_file_mb ?? 25 };

  if (!token) {
    return (
      <Screen>
        <EmptyState
          icon="lock-closed-outline"
          title="Sign in to see your report"
          action={
            <Button
              label="Sign in"
              onPress={() => {
                session.rememberReturn(`/my-reports/${encodeURIComponent(ref ?? "")}`);
                router.push("/sign-in");
              }}
            />
          }
        />
      </Screen>
    );
  }
  if (page.loading && !report) return <Loading label="Loading your report" />;
  if (!report) {
    return (
      <Screen>
        <EmptyState icon="document-outline" title={page.notFound ? "Report not found" : "Your report is taking a moment"} message={page.error ?? undefined} action={<Button label="Try again" onPress={() => void page.refresh()} />} />
      </Screen>
    );
  }

  async function withdraw() {
    const yes = await confirmAction({
      title: "Withdraw this report?",
      message: "Our team will stop checking it, and the files you sent will be deleted. This can't be undone. If it happens again, you can send a new report.",
      confirmLabel: "Yes, withdraw it",
      cancelLabel: "Keep it",
      destructive: true,
    });
    if (!yes || !report) return;
    setWithdrawing(true);
    try {
      const r = await api.post<{ message: string; data: MyReportDetail }>(`me/reports/${encodeURIComponent(report.ref)}/withdraw`);
      setOverride(r.data);
      setNotice(r.message);
      setActionError(null);
    } catch (e) {
      setActionError(errorMessage(e));
    } finally {
      setWithdrawing(false);
    }
  }

  const step = reportStep(report.status);

  return (
    <Screen refreshControl={<RefreshControl refreshing={page.refreshing} onRefresh={() => void page.refresh()} tintColor={colors.accent} />}>
      {notice ? <FormMessage tone="success">{notice}</FormMessage> : null}
      {actionError ? <FormMessage>{actionError}</FormMessage> : null}

      <View style={styles.inline}>
        <ReportStatusPill status={report.status} label={report.status_label} />
        <IncidentTypeChip type={report.type} />
        <AppText variant="small" faint selectable>
          {report.ref}
        </AppText>
      </View>
      <AppText variant="title" accessibilityRole="header">
        {report.title}
      </AppText>

      <View style={styles.progress} accessibilityLabel={`Where your report is: ${step === 2 ? report.status_label : STEPS[step]}`}>
        {STEPS.map((label, i) => (
          <View key={label} style={styles.progressStep}>
            <View style={[styles.progressBar, { backgroundColor: i <= step ? palette.pandan[600] : colors.border }]} />
            <AppText variant="small" muted={i !== step}>
              {i === 2 && step === 2 ? report.status_label : label}
            </AppText>
          </View>
        ))}
      </View>

      {report.needs_reply ? <FormMessage tone="warning">Our team needs a little more from you. Please read their message below and reply.</FormMessage> : null}
      {report.decision_note ? (
        <Card style={{ backgroundColor: colors.surfaceMuted }}>
          <AppText variant="small">
            <AppText variant="smallStrong">Why: </AppText>
            {report.decision_note}
          </AppText>
        </Card>
      ) : null}
      {report.is_alert || report.duplicate_of ? (
        <Pressable
          onPress={() => router.push(alertRoute(report.is_alert ? report.ref : (report.duplicate_of as string)))}
          accessibilityRole="link"
          style={[styles.alertLink, { backgroundColor: isDark ? palette.pandan[950] : palette.pandan[50] }]}
        >
          <Ionicons name="checkmark-circle" size={20} color={palette.pandan[600]} />
          <AppText variant="smallStrong" style={{ flex: 1 }}>
            {report.is_alert ? "Your report is now a public alert. See it" : "Someone already reported this. See the public alert"}
          </AppText>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
      ) : null}

      {report.timeline.length ? (
        <View style={styles.block}>
          <AppText variant="heading" accessibilityRole="header">
            What&apos;s happened so far
          </AppText>
          {report.timeline.map((item) => (
            <TimelineItem key={item.id} item={item} />
          ))}
        </View>
      ) : null}

      {report.can_reply ? (
        <ReplyBox
          key={report.updated_at}
          report={report}
          maxFiles={limits.maxFiles}
          maxFileMb={limits.maxFileMb}
          onSent={(r, m) => {
            setOverride(r);
            setNotice(m);
          }}
        />
      ) : null}

      <Card>
        <AppText variant="heading" accessibilityRole="header">
          What you sent
        </AppText>
        <AppText variant="small" faint>
          Only you and our verifiers can see this.
        </AppText>
        <Fact label="Happened" value={formatDateTime(report.occurred_at)} />
        <Fact label="Sent" value={formatDateTime(report.created_at)} />
        <Fact label="Your name on a public alert" value={report.is_anonymous ? "Hidden (“A Cendol Satay reader”)" : "Shown"} />
        {report.area ? <Fact label="Area" value={report.area.name} /> : null}
        <AppText>{report.description}</AppText>
        <MapView
          label="Map showing where you dropped the pin"
          pins={[{ id: report.ref, latitude: report.latitude, longitude: report.longitude, label: report.title, tone: "satay" }]}
          center={{ latitude: report.latitude, longitude: report.longitude }}
          zoom={16}
          style={styles.map}
        />
        {report.address ? (
          <AppText variant="small" muted>
            Near {report.address}
          </AppText>
        ) : null}
        {report.files.length ? (
          <View style={{ gap: 4 }}>
            <AppText variant="smallStrong">Your files</AppText>
            {report.files.map((f) => (
              <FileRow key={f.id} file={f} />
            ))}
          </View>
        ) : null}
      </Card>

      {report.can_withdraw ? (
        <View style={styles.block}>
          <AppText variant="small" muted>
            Sent this by mistake, or it sorted itself out?
          </AppText>
          <Button tone="danger" icon="arrow-undo-outline" label="Withdraw report" busy={withdrawing} onPress={() => void withdraw()} />
        </View>
      ) : null}
    </Screen>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <AppText variant="small" faint>
        {label}
      </AppText>
      <AppText variant="bodyStrong">{value}</AppText>
    </View>
  );
}

function FileRow({ file }: { file: MyReportFile }) {
  const icon = { image: "image-outline", video: "videocam-outline", audio: "mic-outline", document: "document-text-outline" }[file.kind] as "image-outline";
  const colors = useColors();
  return (
    <View style={styles.inline}>
      <Ionicons name={icon} size={16} color={colors.textMuted} />
      <AppText variant="small" style={[{ flex: 1 }, !file.kept && { textDecorationLine: "line-through" }]} numberOfLines={1} muted={!file.kept}>
        {file.name}
      </AppText>
      <AppText variant="small" faint>
        {file.kept ? fileSize(file.size) : "Deleted"}
      </AppText>
    </View>
  );
}

function TimelineItem({ item }: { item: MyReportTimelineItem }) {
  const colors = useColors();
  const files = item.files.length ? (
    <AppText variant="small" muted>
      Files: {item.files.join(", ")}
    </AppText>
  ) : null;

  if (item.kind === "message" || item.kind === "reply" || item.kind === "note") {
    const mine = item.from === "you";
    return (
      <View style={[styles.message, mine ? styles.mine : styles.theirs]}>
        <AppText variant="caps" muted>
          {mine ? "You" : "Cendol Satay team"}
        </AppText>
        <View style={[styles.bubble, mine ? { backgroundColor: palette.pandan[600] } : { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }]}>
          <AppText variant="small" color={mine ? palette.white : undefined}>
            {item.body ?? (item.files.length ? "Added files" : "")}
          </AppText>
          {files}
        </View>
        <AppText variant="small" faint>
          {formatDateTime(item.at)}
        </AppText>
      </View>
    );
  }

  const text =
    item.kind === "submitted"
      ? "You sent this report."
      : item.kind === "status"
        ? `Status: ${item.status ?? "updated"}`
        : item.kind === "evidence"
          ? item.from === "you"
            ? "You added files."
            : "Files were added."
          : item.kind === "alert"
            ? "Our team posted a public alert."
            : "Updated.";
  return (
    <View style={styles.event}>
      <View style={[styles.eventPill, { backgroundColor: colors.surfaceMuted }]}>
        <AppText variant="smallStrong" muted>
          {text}
        </AppText>
      </View>
      {item.body && item.kind !== "submitted" ? (
        <AppText variant="small" style={{ textAlign: "center" }}>
          {item.body}
        </AppText>
      ) : null}
      {files}
      <AppText variant="small" faint>
        {formatDateTime(item.at)}
      </AppText>
    </View>
  );
}

function ReplyBox({ report, maxFiles, maxFileMb, onSent }: { report: MyReportDetail; maxFiles: number; maxFileMb: number; onSent: (report: MyReportDetail, message: string) => void }) {
  const [message, setMessage] = useState("");
  const [files, setFiles] = useState<LocalFile[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send() {
    if (!message.trim() && !files.length) {
      setProblem("Please write a reply or add a file.");
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      const r = await uploadForm<{ message: string; data: MyReportDetail }>(`me/reports/${encodeURIComponent(report.ref)}/updates`, { message: message.trim() || null }, files);
      onSent(r.data, r.message);
    } catch (e) {
      setErrors(fieldErrors(e));
      setProblem(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <Card style={report.needs_reply ? { borderColor: palette.marigold[400], borderWidth: 2 } : undefined}>
      <AppText variant="heading" accessibilityRole="header">
        {report.needs_reply ? "Reply to our team" : "Add more to your report"}
      </AppText>
      {problem ? <FormMessage>{problem}</FormMessage> : null}
      <TextField label="Your message" value={message} onChangeText={setMessage} maxLength={3000} multiline error={errors.message} hint="Only our team sees this." />
      <EvidencePicker label="More photos, videos, voice notes or PDF (optional)" files={files} onChange={setFiles} maxFiles={maxFiles} maxFileMb={maxFileMb} error={filesError(errors)} />
      <Button label={busy ? "Sending…" : "Send"} icon="send" busy={busy} onPress={() => void send()} />
    </Card>
  );
}

const styles = StyleSheet.create({
  inline: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 },
  progress: { flexDirection: "row", gap: space.sm },
  progressStep: { flex: 1, gap: 4 },
  progressBar: { height: 8, borderRadius: radius.pill },
  alertLink: { flexDirection: "row", alignItems: "center", gap: space.sm, padding: space.md, borderRadius: radius.control + 2 },
  block: { gap: space.md },
  map: { height: 180, borderRadius: radius.control },
  message: { gap: 4, maxWidth: "88%" },
  mine: { alignSelf: "flex-end", alignItems: "flex-end" },
  theirs: { alignSelf: "flex-start", alignItems: "flex-start" },
  bubble: { borderRadius: 16, paddingHorizontal: space.lg, paddingVertical: space.md, gap: 4 },
  event: { alignItems: "center", gap: 2 },
  eventPill: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 4 },
});
