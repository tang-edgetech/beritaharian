import type { BannerAction, PublicBanner } from "@cendol/api-client";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, View } from "react-native";
import { useT } from "@/i18n";
import { api, ping } from "@/lib/api";
import { openContentLink } from "@/lib/routes";
import { fonts, palette, radius, space, useColors } from "@/lib/theme";
import { MediaImage } from "./media";
import { AppText, SectionTitle, type IconName } from "./ui";

/* Home page banners from Admin › Home Banners, as on the website: Premium in a swipeable slider, the rest as cards. */

const seen = new Set<string>();

/** Counts each banner as seen once per app session (the website counts once per page view). */
function countViews(ids: string[]) {
  const fresh = ids.filter((id) => !seen.has(id));
  if (!fresh.length) return;
  fresh.forEach((id) => seen.add(id));
  void api.post("public/banners/views", { ids: fresh.slice(0, 20) }).catch(() => undefined);
}

function tap(banner: PublicBanner) {
  if (!banner.href || banner.action === "none") return;
  ping(`public/banners/${encodeURIComponent(banner.id)}/click`);
  openContentLink(banner.href);
}

const ICON: Record<BannerAction, IconName> = { link: "arrow-forward", new_tab: "open-outline", whatsapp: "logo-whatsapp", email: "mail-outline", none: "arrow-forward" };

function useButtonLabel() {
  const t = useT();
  return (b: PublicBanner) =>
    b.button_label || (b.action === "whatsapp" ? t("Chat on WhatsApp") : b.action === "email" ? t("Send an e-mail") : b.action === "new_tab" ? t("Visit website") : t("Find out more"));
}

/** Premium banners: one at a time, swipe for the next, with dots. */
export function BannerSlider({ banners }: { banners: PublicBanner[] }) {
  const t = useT();
  const colors = useColors();
  const label = useButtonLabel();
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);
  const ids = banners.map((b) => b.id).join(",");

  useEffect(() => {
    if (ids) countViews(ids.split(","));
  }, [ids]);

  if (!banners.length) return null;

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width) setIndex(Math.round(e.nativeEvent.contentOffset.x / width));
  };

  return (
    <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} accessibilityLabel={t("Promotions")}>
      <ScrollView ref={scroller} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onScroll} onScroll={onScroll} scrollEventThrottle={64}>
        {banners.map((b) => (
          <Pressable
            key={b.id}
            onPress={() => tap(b)}
            disabled={!b.href || b.action === "none"}
            accessibilityRole={b.href ? "link" : "image"}
            accessibilityLabel={[b.title, b.subtitle, b.is_sponsored ? t("Sponsored") : null].filter(Boolean).join(". ")}
            style={({ pressed }) => [{ width: width || undefined }, styles.slide, pressed && styles.pressed]}
          >
            <MediaImage media={b.image} size="large" style={styles.slideImage} />
            <View style={styles.slideShade} />
            <View style={styles.slideText}>
              {b.is_sponsored ? <Text style={styles.sponsored}>{t("Sponsored")}</Text> : null}
              <Text style={styles.slideTitle} numberOfLines={2}>
                {b.title}
              </Text>
              {b.subtitle ? (
                <Text style={styles.slideSubtitle} numberOfLines={2}>
                  {b.subtitle}
                </Text>
              ) : null}
              {b.href && b.action !== "none" ? (
                <View style={styles.slideButton}>
                  <Text style={styles.slideButtonText}>{label(b)}</Text>
                  <Ionicons name={ICON[b.action]} size={14} color={palette.gula[900]} />
                </View>
              ) : null}
            </View>
          </Pressable>
        ))}
      </ScrollView>
      {banners.length > 1 ? (
        <View style={styles.dots} accessibilityLabel={t("Banner {current} of {count}", { current: index + 1, count: banners.length })}>
          {banners.map((b, i) => (
            <Pressable
              key={b.id}
              onPress={() => scroller.current?.scrollTo({ x: i * width, animated: true })}
              accessibilityRole="button"
              accessibilityLabel={t("Show banner {number}", { number: i + 1 })}
              hitSlop={8}
              style={[styles.dot, { backgroundColor: i === index ? colors.accent : colors.border }]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Standard and Basic banners: picture cards side by side, swipe for more. */
export function BannerCards({ banners, title }: { banners: PublicBanner[]; title: string }) {
  const t = useT();
  const colors = useColors();
  const label = useButtonLabel();
  const ids = banners.map((b) => b.id).join(",");

  useEffect(() => {
    if (ids) countViews(ids.split(","));
  }, [ids]);

  if (!banners.length) return null;
  return (
    <View>
      <SectionTitle>{title}</SectionTitle>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cards}>
        {banners.map((b) => (
          <Pressable
            key={b.id}
            onPress={() => tap(b)}
            disabled={!b.href || b.action === "none"}
            accessibilityRole={b.href ? "link" : "image"}
            accessibilityLabel={[b.title, b.subtitle, b.is_sponsored ? t("Sponsored") : null].filter(Boolean).join(". ")}
            style={({ pressed }) => [styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, pressed && styles.pressed]}
          >
            <MediaImage media={b.image} size="card" style={b.level === "basic" ? styles.cardImageBasic : styles.cardImage} />
            <View style={styles.cardText}>
              {b.is_sponsored ? (
                <AppText variant="small" faint>
                  {t("Sponsored")}
                </AppText>
              ) : null}
              <AppText variant="bodyStrong" numberOfLines={2}>
                {b.title}
              </AppText>
              {b.href && b.action !== "none" ? (
                <AppText variant="small" color={colors.link} numberOfLines={1}>
                  {label(b)}
                </AppText>
              ) : null}
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  slide: { aspectRatio: 3 / 2, borderRadius: radius.card, overflow: "hidden", justifyContent: "flex-end" },
  slideImage: { ...StyleSheet.absoluteFill },
  slideShade: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(20, 12, 6, 0.35)" },
  slideText: { padding: space.lg, gap: 4 },
  sponsored: { color: palette.white, fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1, textTransform: "uppercase", opacity: 0.9 },
  slideTitle: { color: palette.white, fontFamily: fonts.displayBlack, fontSize: 22, lineHeight: 26 },
  slideSubtitle: { color: palette.white, fontFamily: fonts.body, fontSize: 14, lineHeight: 19 },
  slideButton: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", marginTop: space.sm, backgroundColor: palette.marigold[300], borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 8 },
  slideButtonText: { color: palette.gula[900], fontFamily: fonts.bodyBold, fontSize: 14 },
  dots: { flexDirection: "row", justifyContent: "center", gap: 8, marginTop: space.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  cards: { gap: space.md, paddingRight: space.lg },
  card: { width: 240, borderRadius: radius.card, borderWidth: StyleSheet.hairlineWidth, overflow: "hidden" },
  cardImage: { aspectRatio: 16 / 9 },
  cardImageBasic: { aspectRatio: 4 / 3 },
  cardText: { padding: space.md, gap: 2 },
  pressed: { opacity: 0.8 },
});
