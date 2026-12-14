import type { ContactKey, PlaceDetail, PlaceLocation, ProfileButton as ProfileButtonKind, PublicReview } from "@cendol/api-client";
import { Ionicons } from "@expo/vector-icons";
import { Stack, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { MapView } from "@/components/map/map-view";
import { MediaImage } from "@/components/media";
import { OpenNowLine, SectorChip, Stars, SupporterBadge } from "@/components/places";
import { AppText, Button, Card, EmptyState, Loading, Screen, SectionTitle, type IconName } from "@/components/ui";
import { msg, plural, useLang, useT } from "@/i18n";
import { ping } from "@/lib/api";
import { siteLink } from "@/lib/config";
import { formatDate, ratingText } from "@/lib/format";
import { directionsUrl, openLink, telUrl, webUrl, whatsappUrl } from "@/lib/links";
import { palette, radius, space, useColors, useIsDark } from "@/lib/theme";
import { useApi } from "@/lib/use-api";

// one view per place per visit, like the website's place tracker
const recentViews = new Map<string, number>();

/** Counts a tap on call / WhatsApp / directions (POST public/places/{slug}/contact), then opens the link. */
function contact(slug: string, url: string) {
  ping(`public/places/${encodeURIComponent(slug)}/contact`);
  void openLink(url);
}

const CONTACTS: { key: ContactKey; label: string; icon: IconName; url: (v: string) => string }[] = [
  { key: "phone", label: msg("Call"), icon: "call-outline", url: telUrl },
  { key: "whatsapp", label: "WhatsApp", icon: "logo-whatsapp", url: whatsappUrl },
  { key: "email", label: msg("Email"), icon: "mail-outline", url: (v) => `mailto:${v}` },
  { key: "website", label: msg("Website"), icon: "globe-outline", url: webUrl },
  { key: "facebook", label: "Facebook", icon: "logo-facebook", url: webUrl },
  { key: "instagram", label: "Instagram", icon: "logo-instagram", url: (v) => (v.startsWith("http") ? v : `https://instagram.com/${v.replace(/^@/, "")}`) },
  { key: "tiktok", label: "TikTok", icon: "logo-tiktok", url: (v) => (v.startsWith("http") ? v : `https://www.tiktok.com/@${v.replace(/^@/, "")}`) },
];

/** One place: photos, hours, contacts, branches and reviews. */
export default function PlaceScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const colors = useColors();
  const t = useT();
  const page = useApi<{ data: PlaceDetail }>(slug ? `public/places/${encodeURIComponent(slug)}` : null);
  const place = page.data?.data;

  useEffect(() => {
    if (!place) return;
    const now = Date.now();
    if (now - (recentViews.get(place.slug) ?? 0) < 5000) return;
    recentViews.set(place.slug, now);
    ping(`public/places/${encodeURIComponent(place.slug)}/view`);
  }, [place]);

  if (page.loading && !place) return <Loading label={t("Loading the place")} />;
  if (!place) {
    return (
      <Screen>
        <EmptyState
          icon={page.notFound ? "storefront-outline" : "cloud-offline-outline"}
          title={page.notFound ? t("Place not found") : t("This place is taking a moment")}
          message={page.notFound ? t("It may have closed or moved.") : (page.error ?? undefined)}
          action={page.notFound ? undefined : <Button label={t("Try again")} onPress={() => void page.refresh()} />}
        />
      </Screen>
    );
  }

  const lead = leadButton(place);
  // the own website is already the lead button, so it is not repeated among the contacts
  const contacts = CONTACTS.filter((c) => place.contacts[c.key] && !(c.key === "website" && lead === "official"));

  return (
    <>
      <Stack.Screen options={{ title: place.sector?.name ?? t("Place") }} />
      <Screen refreshControl={<RefreshControl refreshing={page.refreshing} onRefresh={() => void page.refresh()} tintColor={colors.accent} />}>
        {place.photos.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos} accessibilityLabel={t("Photos")}>
            {place.photos.map((p, i) => (
              <MediaImage key={p.id} media={p} size={i === 0 ? "large" : "card"} style={i === 0 ? styles.photoMain : styles.photo} />
            ))}
          </ScrollView>
        ) : (
          <MediaImage media={null} style={styles.photoPlaceholder} />
        )}

        <View style={styles.header}>
          <View style={styles.inline}>
            {place.logo ? <MediaImage media={place.logo} size="thumb" style={styles.logo} /> : null}
            <SectorChip sector={place.sector} />
            {place.is_supporter ? <SupporterBadge /> : null}
          </View>
          <AppText variant="title" accessibilityRole="header">
            {place.name}
          </AppText>
          <View style={styles.inline}>
            {place.rating_count ? <Stars value={place.rating_avg} size={16} /> : null}
            <AppText variant="bodyStrong">{ratingText(place.rating_avg, place.rating_count)}</AppText>
          </View>
          {place.locations[0] ? <OpenNowLine open={place.locations[0].open_now} label={place.locations[0].hours_today} /> : null}
          {place.description ? <AppText muted>{place.description}</AppText> : null}
        </View>

        <ProfileButton place={place} lead={lead} />

        {contacts.length ? (
          <View style={styles.contacts}>
            {contacts.map((c) => (
              <Button key={c.key} small tone={c.key === "phone" || c.key === "whatsapp" ? "accent" : "secondary"} icon={c.icon} label={t(c.label)} onPress={() => contact(place.slug, c.url(place.contacts[c.key] as string))} />
            ))}
          </View>
        ) : null}

        {place.details.length ? (
          <View style={styles.block}>
            <SectionTitle>{t("Good to know")}</SectionTitle>
            {place.details.map((d) => (
              <View key={d.key} style={[styles.detail, { borderBottomColor: colors.border }]}>
                <AppText muted style={{ flex: 1 }}>
                  {d.label}
                </AppText>
                <AppText variant="bodyStrong" style={styles.detailValue}>
                  {d.display}
                </AppText>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.block}>
          <SectionTitle>{place.locations.length > 1 ? t("{count} branches", { count: place.locations.length }) : t("Where & when")}</SectionTitle>
          {place.locations.map((location) => (
            <Branch key={location.id} location={location} name={place.name} slug={place.slug} />
          ))}
        </View>

        <View style={styles.block}>
          <SectionTitle>{t("Reviews")}</SectionTitle>
          {place.reviews.length ? (
            place.reviews.map((r) => <Review key={r.id} review={r} />)
          ) : (
            <Card style={{ backgroundColor: colors.surfaceMuted }}>
              <AppText muted>{t("No reviews yet. Been here? You can write a review on the Cendol Satay website.")}</AppText>
            </Card>
          )}
          {place.rating_count > place.reviews.length ? (
            <AppText variant="small" muted>
              {t("Showing {shown} of {count} reviews.", { shown: place.reviews.length, count: place.rating_count })}
            </AppText>
          ) : null}
          <AppText variant="small" faint>
            {t("Every review here comes with proof of a visit: a receipt checked by our team or a check-in at the place.")}
          </AppText>
        </View>
      </Screen>
    </>
  );
}

function Branch({ location, name, slug }: { location: PlaceLocation; name: string; slug: string }) {
  const t = useT();
  const openDays = location.week.filter((d) => d.periods.length);
  return (
    <Card>
      {location.label ? <AppText variant="subheading">{location.label}</AppText> : null}
      <View style={styles.inlineTop}>
        <Ionicons name="location-outline" size={18} color={palette.santan[500]} />
        <AppText style={{ flex: 1 }}>
          {location.address}
          {location.postcode ? `, ${location.postcode}` : ""}
          {location.area ? ` · ${location.area.name}` : ""}
        </AppText>
      </View>
      <MapView
        label={t("Map showing {name}", { name })}
        pins={[{ id: location.id, latitude: location.latitude, longitude: location.longitude, label: location.label ?? name, tone: "marigold" }]}
        center={{ latitude: location.latitude, longitude: location.longitude }}
        zoom={16}
        style={styles.branchMap}
      />
      <View style={styles.inline}>
        <Button small tone="accent" icon="navigate-outline" label={t("Directions")} onPress={() => contact(slug, directionsUrl(location.latitude, location.longitude))} />
        {location.phone ? <Button small tone="secondary" icon="call-outline" label={location.phone} onPress={() => contact(slug, telUrl(location.phone as string))} /> : null}
      </View>
      <OpenNowLine open={location.open_now} label={location.hours_today} />
      {openDays.length ? (
        <View style={styles.hours} accessibilityLabel={t("Opening hours")}>
          {location.week.map((d) => (
            <View key={d.day} style={styles.hoursRow}>
              <AppText variant="small" muted style={{ width: 96 }}>
                {d.name}
              </AppText>
              <AppText variant="small" style={{ flex: 1 }}>
                {d.periods.length ? d.periods.map((p) => p.label).join(", ") : t("Closed")}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}
      {location.hours_note ? (
        <AppText variant="small" faint>
          {location.hours_note}
        </AppText>
      ) : null}
    </Card>
  );
}

function Review({ review }: { review: PublicReview }) {
  const colors = useColors();
  const isDark = useIsDark();
  const t = useT();
  const lang = useLang();
  return (
    <View style={[styles.review, { borderBottomColor: colors.border }]}>
      <View style={styles.inline}>
        <Stars value={review.rating} />
        <AppText variant="smallStrong">{review.author_name}</AppText>
        {review.is_verified_visit ? (
          <View style={styles.inline} accessible accessibilityLabel={t("Verified visit")}>
            <Ionicons name="checkmark-circle" size={14} color={isDark ? palette.pandan[300] : palette.pandan[700]} />
            <AppText variant="small" color={isDark ? palette.pandan[300] : palette.pandan[700]}>
              {t("Verified visit")}
            </AppText>
          </View>
        ) : null}
      </View>
      {review.title ? <AppText variant="bodyStrong">{review.title}</AppText> : null}
      <AppText>{review.body}</AppText>
      {review.photos.length ? (
        <ScrollView horizontal contentContainerStyle={{ gap: space.sm }}>
          {review.photos.map((p) => (
            <MediaImage key={p.id} media={p} size="thumb" style={styles.reviewPhoto} />
          ))}
        </ScrollView>
      ) : null}
      <AppText variant="small" faint>
        {[review.visited_on ? t("Visited {date}", { date: formatDate(review.visited_on, lang) }) : null, review.branch_label, review.helpful_count ? plural(t, review.helpful_count, "{count} person found this helpful", "{count} people found this helpful") : null].filter(Boolean).join(" · ")}
      </AppText>
      {review.reply ? (
        <View style={[styles.reply, { backgroundColor: colors.surfaceMuted }]}>
          <AppText variant="smallStrong">{t("Reply from the owner")}</AppText>
          <AppText variant="small">{review.reply.body}</AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  photos: { gap: space.sm },
  photoMain: { width: 300, height: 200, borderRadius: radius.card },
  photo: { width: 160, height: 200, borderRadius: radius.card },
  photoPlaceholder: { height: 140, borderRadius: radius.card },
  header: { gap: space.sm },
  logo: { width: 48, height: 48, borderRadius: radius.control },
  inline: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: space.sm },
  inlineTop: { flexDirection: "row", alignItems: "flex-start", gap: space.sm },
  contacts: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  block: { gap: space.md },
  detail: { flexDirection: "row", gap: space.md, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  detailValue: { textAlign: "right", flexShrink: 1 },
  branchMap: { height: 160, borderRadius: radius.control },
  hours: { gap: 2 },
  hoursRow: { flexDirection: "row" },
  review: { gap: space.xs, paddingBottom: space.md, borderBottomWidth: StyleSheet.hairlineWidth },
  reviewPhoto: { width: 88, height: 88, borderRadius: radius.control },
  reply: { borderRadius: radius.control, padding: space.md, gap: 2, marginTop: space.xs },
});

/** Which button leads the profile: the owner's checked own website, or the business's landing page on our site. */
function leadButton(place: PlaceDetail): ProfileButtonKind | null {
  if (place.profile_button !== undefined) return place.profile_button === "official" && !place.official_website ? null : (place.profile_button ?? null);
  return place.has_website ? "landing" : null;
}

function hostOf(url: string): string {
  const match = /^https?:\/\/([^/?#]+)/i.exec(url);
  return (match ? match[1] : url).replace(/^www\./, "");
}

/**
 * "Official Website" opens the business's own site in the phone's browser (taps are counted like the other contacts);
 * "Visit Website" opens its landing page on Cendol Satay.
 */
function ProfileButton({ place, lead }: { place: PlaceDetail; lead: ProfileButtonKind | null }) {
  const t = useT();
  if (lead === "official" && place.official_website) {
    const href = webUrl(place.official_website);
    return (
      <Button
        icon="globe-outline"
        label={`${t("Official Website")} · ${hostOf(href)}`}
        accessibilityHint={t("Opens in your browser")}
        onPress={() => contact(place.slug, href)}
      />
    );
  }
  if (lead === "landing") {
    const site = siteLink(`/site/${encodeURIComponent(place.slug)}`);
    if (!site) return null;
    return <Button icon="globe-outline" label={t("Visit website")} accessibilityHint={t("Opens in your browser")} onPress={() => void openLink(site)} />;
  }
  return null;
}
