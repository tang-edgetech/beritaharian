import type { IncidentType, MyReportDetail } from "@cendol/api-client";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { EmergencyBanner, myReportRoute } from "@/components/civic";
import { EvidencePicker, filesError } from "@/components/evidence-picker";
import { useCaptcha } from "@/components/turnstile/use-captcha";
import { MapView } from "@/components/map/map-view";
import { BrandIcon } from "@/components/places";
import { AppText, Button, Card, FilterChip, FormMessage, Loading, Screen, SwitchRow, TextField } from "@/components/ui";
import { msg, useLang, useT } from "@/i18n";
import { errorMessage, fieldErrors, uploadForm, type LocalFile } from "@/lib/api";
import { CAPTCHA_MISSING_MESSAGE } from "@/lib/captcha";
import { formatDateTime, insideMelaka, localIso } from "@/lib/format";
import { locateMe, type Point } from "@/lib/location";
import { session, useSession } from "@/lib/session";
import { palette, radius, space, toneFor, useColors, useIsDark } from "@/lib/theme";
import { useApi } from "@/lib/use-api";

interface PublicSettings {
  data: { reports?: { max_files?: number; max_file_mb?: number; purge_rejected_days?: number } };
}

/** "When did it happen?" A few taps instead of a date picker; the API accepts the last 30 days. */
const WHEN: { label: string; minutesAgo: number }[] = [
  { label: msg("Happening now"), minutesAgo: 0 },
  { label: msg("Within the hour"), minutesAgo: 30 },
  { label: msg("A few hours ago"), minutesAgo: 180 },
  { label: msg("Earlier today"), minutesAgo: 360 },
  { label: msg("Yesterday"), minutesAgo: 24 * 60 },
  { label: msg("This week"), minutesAgo: 3 * 24 * 60 },
];

/** Report: signed-out readers see how it works; signed-in readers get the map-first form, like the website's /report. */
export default function ReportScreen() {
  const { token } = useSession();
  const t = useT();
  const settings = useApi<PublicSettings>("settings/public");
  const types = useApi<{ data: IncidentType[] }>("public/alert-types");
  const r = settings.data?.data.reports ?? {};
  const limits = { maxFiles: r.max_files ?? 6, maxFileMb: r.max_file_mb ?? 25, purgeDays: r.purge_rejected_days ?? 180 };

  return (
    <Screen>
      <AppText muted>{t("Floods, road damage, fires, blocked drains: tell us what you saw and where. Our team checks every report before anything is shown to the public.")}</AppText>
      <EmergencyBanner />
      {!token ? (
        <SignedOut />
      ) : types.loading && !types.data ? (
        <Loading />
      ) : (
        <ReportForm types={types.data?.data ?? []} limits={limits} typesError={types.error} />
      )}
    </Screen>
  );
}

function SignedOut() {
  const t = useT();
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        {t("How it works")}
      </AppText>
      <Step icon="location-outline" title={t("Drop a pin")}>
        {t("Tap the map where it happened, or use your phone's location.")}
      </Step>
      <Step icon="camera-outline" title={t("Add photos and details")}>
        {t("Photos, short videos, voice notes or a PDF help our team check faster.")}
      </Step>
      <Step icon="shield-checkmark-outline" title={t("We check it")}>
        {t("A verifier looks at every report. If it checks out, we post an alert in our own words, with blurred photos.")}
      </Step>
      <Step icon="eye-off-outline" title={t("Your name, your choice")}>
        {t("You can hide your name from the public. Your own words, files and contact details are never shown.")}
      </Step>
      <AppText variant="small" muted>
        {t("You need to sign in so we can tell you what happens with your report.")}
      </AppText>
      <Button
        label={t("Sign in to report")}
        onPress={() => {
          session.rememberReturn("/report");
          router.push("/sign-in");
        }}
      />
      <Button
        label={t("Create an account")}
        tone="secondary"
        onPress={() => {
          session.rememberReturn("/report");
          router.push("/register");
        }}
      />
    </Card>
  );
}

function Step({ icon, title, children }: { icon: "location-outline" | "camera-outline" | "shield-checkmark-outline" | "eye-off-outline"; title: string; children: ReactNode }) {
  const isDark = useIsDark();
  return (
    <View style={styles.step}>
      <View style={[styles.stepIcon, { backgroundColor: isDark ? palette.gula[800] : palette.marigold[100] }]}>
        <Ionicons name={icon} size={20} color={isDark ? palette.marigold[200] : palette.gula[900]} />
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText variant="small" muted>
          {children}
        </AppText>
      </View>
    </View>
  );
}

function ReportForm({ types, limits, typesError }: { types: IncidentType[]; limits: { maxFiles: number; maxFileMb: number; purgeDays: number }; typesError: string | null }) {
  const colors = useColors();
  const isDark = useIsDark();
  const t = useT();
  const lang = useLang();
  const [point, setPoint] = useState<Point | null>(null);
  const [focus, setFocus] = useState<(Point & { zoom?: number; at: number }) | null>(null);
  const [locating, setLocating] = useState(false);
  const [type, setType] = useState("");
  const [address, setAddress] = useState("");
  const [when, setWhen] = useState(0);
  // the rough time shown under the choices; worked out when a choice is tapped (the exact time is taken when sending)
  const [whenAt, setWhenAt] = useState(() => new Date().toISOString());
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<LocalFile[]>([]);
  const [anonymous, setAnonymous] = useState(false);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<{ ref: string; message: string } | null>(null);
  const captcha = useCaptcha("report");

  function placePin(p: Point) {
    setPoint(p);
    setErrors((e) => ({ ...e, latitude: insideMelaka(p.latitude, p.longitude) ? "" : t("Please drop the pin inside Melaka.") }));
  }

  async function pinMyLocation() {
    setLocating(true);
    const result = await locateMe(true);
    setLocating(false);
    if (!result.ok) {
      setErrors((e) => ({ ...e, latitude: `${result.message} ${t("You can also tap the map where it happened.")}` }));
      return;
    }
    placePin(result.point);
    setFocus({ ...result.point, zoom: 17, at: Date.now() });
  }

  async function submit() {
    const local: Record<string, string> = {};
    if (!point) local.latitude = t("Please tap the map where it happened, or use your location.");
    else if (!insideMelaka(point.latitude, point.longitude)) local.latitude = t("Please drop the pin inside Melaka.");
    if (!type) local.type = t("Please choose what kind of thing happened.");
    if (title.trim().length < 5) local.title = t("Please give a short title (at least 5 characters).");
    if (description.trim().length < 20) local.description = t("Please describe what happened in a little more detail (at least 20 characters).");
    if (!consent) local.consent = t("Please confirm you have read how we use your report.");
    setErrors(local);
    if (Object.keys(local).length || !point) {
      setMessage(t("Please check the highlighted parts of the form."));
      return;
    }
    if (captcha.missing) {
      setMessage(t(CAPTCHA_MISSING_MESSAGE));
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const result = await uploadForm<{ message: string; data: MyReportDetail }>(
        "me/reports",
        {
          type,
          latitude: point.latitude.toFixed(6),
          longitude: point.longitude.toFixed(6),
          address: address.trim() || null,
          occurred_at: localIso(new Date(Date.now() - WHEN[when].minutesAgo * 60000)),
          title: title.trim(),
          description: description.trim(),
          is_anonymous: anonymous,
          consent: true,
          ...captcha.fields,
        },
        files,
      );
      setSent({ ref: result.data.ref, message: result.message });
      setPoint(null);
      setType("");
      setAddress("");
      setTitle("");
      setDescription("");
      setFiles([]);
      setAnonymous(false);
      setConsent(false);
      setWhen(0);
      setWhenAt(new Date().toISOString());
    } catch (error) {
      const found = fieldErrors(error);
      setErrors({ ...found, latitude: found.latitude ?? found.longitude ?? "" });
      setMessage(errorMessage(error));
    } finally {
      // a check only works once, passed or not
      captcha.reset();
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <Card>
        <Ionicons name="checkmark-circle" size={40} color={palette.pandan[600]} />
        <AppText variant="heading" accessibilityRole="header">
          {t("Report sent")}
        </AppText>
        <AppText>{sent.message}</AppText>
        <View style={[styles.refBox, { backgroundColor: colors.surfaceMuted }]}>
          <AppText variant="caps" muted>
            {t("Your reference")}
          </AppText>
          <AppText variant="title" selectable>
            {sent.ref}
          </AppText>
        </View>
        <AppText variant="small" muted>
          {t("We'll tell you here and by notification when our team has checked it.")}
        </AppText>
        <Button label={t("See your report")} onPress={() => router.push(myReportRoute(sent.ref))} />
        <Button label={t("Send another report")} tone="secondary" onPress={() => setSent(null)} />
      </Card>
    );
  }

  return (
    <View style={styles.form}>
      {message ? <FormMessage>{message}</FormMessage> : null}
      {typesError ? <FormMessage>{typesError}</FormMessage> : null}

      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">
          {t("1. Where did it happen?")}
        </AppText>
        <AppText variant="small" muted>
          {t("Tap the map to drop a pin, then drag it to the exact spot.")}
        </AppText>
        <View>
          <MapView label={t("Map for choosing where it happened")} picker={{ value: point, onChange: placePin }} focus={focus} style={[styles.map, { borderColor: errors.latitude ? colors.danger : colors.border }]} />
          <Button small tone="primary" icon="locate" label={locating ? t("Finding you…") : t("Use my location")} busy={locating} onPress={() => void pinMyLocation()} style={styles.locate} />
        </View>
        {errors.latitude ? (
          <AppText variant="small" color={colors.danger} accessibilityRole="alert">
            {errors.latitude}
          </AppText>
        ) : point ? (
          <AppText variant="small" faint>
            {t("Pin placed. Drag it if it isn't quite right.")}
          </AppText>
        ) : null}
        <TextField label={t("Near… (optional)")} value={address} onChangeText={setAddress} maxLength={300} placeholder={t("e.g. opposite the Jonker Walk night market entrance")} error={errors.address} />
      </View>

      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">
          {t("2. What kind of thing?")}
        </AppText>
        {types.map((option) => {
          const checked = type === option.slug;
          const tone = toneFor(option.color, isDark);
          return (
            <Pressable
              key={option.slug}
              onPress={() => setType(option.slug)}
              accessibilityRole="radio"
              accessibilityState={{ checked }}
              accessibilityLabel={option.description ? `${option.name}. ${option.description}` : option.name}
              style={[styles.typeOption, { borderColor: checked ? palette.pandan[600] : colors.border, backgroundColor: checked ? (isDark ? palette.pandan[950] : palette.pandan[50]) : colors.surface }]}
            >
              <View style={[styles.typeIcon, { backgroundColor: tone.chip }]}>
                <BrandIcon name={option.icon} size={20} color={tone.chipText} />
              </View>
              <View style={{ flex: 1 }}>
                <AppText variant="bodyStrong">{option.name}</AppText>
                {option.description ? (
                  <AppText variant="small" muted>
                    {option.description}
                  </AppText>
                ) : null}
              </View>
              <Ionicons name={checked ? "radio-button-on" : "radio-button-off"} size={22} color={checked ? palette.pandan[600] : colors.textFaint} />
            </Pressable>
          );
        })}
        {errors.type ? (
          <AppText variant="small" color={colors.danger} accessibilityRole="alert">
            {errors.type}
          </AppText>
        ) : null}
      </View>

      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">
          {t("3. What happened?")}
        </AppText>
        <AppText variant="label">{t("When did it happen?")}</AppText>
        <View style={styles.whenRow}>
          {WHEN.map((w, i) => (
            <FilterChip
              key={w.label}
              label={t(w.label)}
              active={when === i}
              onPress={() => {
                setWhen(i);
                setWhenAt(new Date(Date.now() - w.minutesAgo * 60000).toISOString());
              }}
            />
          ))}
        </View>
        <AppText variant="small" faint>
          {errors.occurred_at ?? t("About {time}. Add the exact time in the description if it matters.", { time: formatDateTime(whenAt, lang) })}
        </AppText>
        <TextField label={t("Short title")} value={title} onChangeText={setTitle} maxLength={150} placeholder={t("e.g. Road flooded outside the school")} error={errors.title} />
        <TextField
          label={t("What did you see?")}
          value={description}
          onChangeText={setDescription}
          maxLength={5000}
          multiline
          error={errors.description}
          hint={t("{count} of at least 20 characters. Say what you saw, how bad it is, and whether it's still happening.", { count: description.trim().length })}
        />
        <EvidencePicker label={t("Photos, videos, voice notes or PDF (optional)")} files={files} onChange={setFiles} maxFiles={limits.maxFiles} maxFileMb={limits.maxFileMb} error={filesError(errors)} />
      </View>

      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">
          {t("4. Your privacy")}
        </AppText>
        <SwitchRow
          label={t("Hide my name from the public")}
          value={anonymous}
          onChange={setAnonymous}
          hint={t("If we post an alert, the public sees “A Cendol Satay reader” instead of your name. Our verifiers still see your name so they can contact you.")}
        />
        <View style={[styles.notice, { backgroundColor: colors.surfaceMuted }]}>
          <AppText variant="bodyStrong">{t("How we use your report")}</AppText>
          <AppText variant="small">• {t("We keep what you send: the pin, the time, your words and files, and your account details.")}</AppText>
          <AppText variant="small">• {t("Our verifiers check it. If it checks out, we post an alert in our own words with blurred photos. Your words, files and contact details are never shown to the public.")}</AppText>
          <AppText variant="small">• {t("We may share your report with the police or other authorities when it is needed and lawful.")}</AppText>
          <AppText variant="small">• {t("If a report is rejected or you withdraw it, its files are deleted after {days} days.", { days: limits.purgeDays })}</AppText>
        </View>
        <SwitchRow label={t("I have read how my report is used and agree to it.")} value={consent} onChange={setConsent} error={errors.consent} />
      </View>

      {captcha.widget}
      <Button label={busy ? t("Sending…") : t("Send report")} icon="send" busy={busy} onPress={() => void submit()} />
    </View>
  );
}

const styles = StyleSheet.create({
  step: { flexDirection: "row", gap: space.md },
  stepIcon: { width: 40, height: 40, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  form: { gap: space.xl },
  section: { gap: space.sm },
  map: { height: 300, borderRadius: radius.card, borderWidth: 1 },
  locate: { position: "absolute", top: space.sm, right: space.sm },
  typeOption: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderRadius: radius.control + 2, borderWidth: 1.5 },
  typeIcon: { width: 40, height: 40, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  whenRow: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  notice: { borderRadius: radius.control + 2, padding: space.md, gap: space.xs },
  refBox: { borderRadius: radius.control, padding: space.md, gap: 2 },
});
