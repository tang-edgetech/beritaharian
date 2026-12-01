import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps, ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type PressableProps,
  type ScrollViewProps,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { useT } from "@/i18n";
import { fonts, palette, radius, space, useColors, useIsDark } from "@/lib/theme";

/*
  The small set of building blocks every screen uses, so screens stay short and look alike.
  Names follow what they are (Button, TextField, FormMessage…), styles use descriptive keys.
*/

export type IconName = ComponentProps<typeof Ionicons>["name"];

// ---------------------------------------------------------------- text

type TextVariant = "title" | "heading" | "subheading" | "body" | "bodyStrong" | "small" | "smallStrong" | "label" | "caps";

export function AppText({ variant = "body", muted, faint, color, style, ...props }: TextProps & { variant?: TextVariant; muted?: boolean; faint?: boolean; color?: string }) {
  const colors = useColors();
  return (
    <Text
      {...props}
      style={[textStyles[variant], { color: color ?? (faint ? colors.textFaint : muted ? colors.textMuted : colors.text) }, style]}
    />
  );
}

const textStyles = StyleSheet.create<Record<TextVariant, TextStyle>>({
  title: { fontFamily: fonts.displayBlack, fontSize: 28, lineHeight: 33 },
  heading: { fontFamily: fonts.displayBlack, fontSize: 21, lineHeight: 26 },
  subheading: { fontFamily: fonts.displayBold, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 22 },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  smallStrong: { fontFamily: fonts.bodySemibold, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fonts.bodySemibold, fontSize: 14, lineHeight: 18 },
  caps: { fontFamily: fonts.bodyBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.8, textTransform: "uppercase" },
});

// ---------------------------------------------------------------- layout

/** A scrolling page with the brand background and comfortable padding. */
export function Screen({ children, contentStyle, ...props }: ScrollViewProps & { children: ReactNode; contentStyle?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  return (
    <ScrollView
      {...props}
      style={[{ flex: 1, backgroundColor: colors.background }, props.style]}
      contentContainerStyle={[layoutStyles.screenContent, contentStyle]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export function Card({ children, style, padded = true }: { children: ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean }) {
  const colors = useColors();
  return <View style={[layoutStyles.card, padded && layoutStyles.cardPadded, { backgroundColor: colors.surface, borderColor: colors.border }, style]}>{children}</View>;
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  const colors = useColors();
  return (
    <View style={[layoutStyles.sectionTitle, { borderBottomColor: colors.text }]}>
      <AppText variant="heading" accessibilityRole="header" style={{ flexShrink: 1 }}>
        {children}
      </AppText>
      {action}
    </View>
  );
}

export function Divider() {
  const colors = useColors();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />;
}

const layoutStyles = StyleSheet.create({
  screenContent: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl * 2 },
  card: { borderRadius: radius.card, borderWidth: StyleSheet.hairlineWidth },
  cardPadded: { padding: space.lg, gap: space.md },
  sectionTitle: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: space.md, borderBottomWidth: 2, paddingBottom: space.xs },
});

// ---------------------------------------------------------------- buttons

type ButtonTone = "primary" | "secondary" | "accent" | "danger" | "ghost";

export function Button({
  label,
  onPress,
  tone = "primary",
  icon,
  busy,
  disabled,
  small,
  style,
  accessibilityHint,
}: {
  label: string;
  onPress?: PressableProps["onPress"];
  tone?: ButtonTone;
  icon?: IconName;
  busy?: boolean;
  disabled?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}) {
  const colors = useColors();
  const look: Record<ButtonTone, { bg: string; fg: string; border: string }> = {
    primary: { bg: colors.primary, fg: colors.onPrimary, border: colors.primary },
    secondary: { bg: "transparent", fg: colors.text, border: colors.border },
    accent: { bg: colors.accent, fg: colors.onAccent, border: colors.accent },
    danger: { bg: "transparent", fg: colors.danger, border: colors.danger },
    ghost: { bg: "transparent", fg: colors.link, border: "transparent" },
  };
  const { bg, fg, border } = look[tone];
  const off = disabled || busy;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: off, busy }}
      style={({ pressed }) => [
        buttonStyles.button,
        small && buttonStyles.small,
        { backgroundColor: bg, borderColor: border, opacity: off ? 0.6 : pressed ? 0.8 : 1 },
        style,
      ]}
    >
      {busy ? <ActivityIndicator size="small" color={fg} /> : icon ? <Ionicons name={icon} size={small ? 16 : 18} color={fg} /> : null}
      <Text style={[buttonStyles.label, small && buttonStyles.labelSmall, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/** A round button with only an icon. Phones have no tooltips, so the label is read out by screen readers. */
export function IconButton({ icon, label, onPress, size = 40, color, background, style }: { icon: IconName; label: string; onPress: () => void; size?: number; color?: string; background?: string; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [buttonStyles.icon, { width: size, height: size, backgroundColor: background ?? "transparent", opacity: pressed ? 0.7 : 1 }, style]}
    >
      <Ionicons name={icon} size={Math.round(size * 0.5)} color={color ?? colors.text} />
    </Pressable>
  );
}

/** A tappable row that opens another screen. */
export function LinkRow({ icon, label, detail, onPress }: { icon: IconName; label: string; detail?: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      style={({ pressed }) => [buttonStyles.linkRow, { backgroundColor: pressed ? colors.border : colors.surfaceMuted }]}
    >
      <Ionicons name={icon} size={18} color={colors.text} />
      <View style={{ flex: 1 }}>
        <AppText variant="bodyStrong">{label}</AppText>
        {detail ? (
          <AppText variant="small" muted>
            {detail}
          </AppText>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

export function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Text onPress={onPress} accessibilityRole="link" style={[buttonStyles.textLink, { color: colors.link }]}>
      {label}
    </Text>
  );
}

const buttonStyles = StyleSheet.create({
  button: { minHeight: 48, borderRadius: radius.pill, borderWidth: 1.5, paddingHorizontal: space.xl, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm },
  small: { minHeight: 38, paddingHorizontal: space.lg },
  label: { fontFamily: fonts.bodyBold, fontSize: 16 },
  labelSmall: { fontSize: 14 },
  icon: { borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  linkRow: { minHeight: 52, borderRadius: radius.control + 2, paddingHorizontal: space.lg, paddingVertical: space.sm, flexDirection: "row", alignItems: "center", gap: space.md },
  textLink: { fontFamily: fonts.bodySemibold, fontSize: 15, textDecorationLine: "underline" },
});

// ---------------------------------------------------------------- forms

export function TextField({ label, error, hint, style, ...input }: TextInputProps & { label: string; error?: string; hint?: string }) {
  const colors = useColors();
  return (
    <View style={formStyles.field}>
      <AppText variant="label">{label}</AppText>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textFaint}
        {...input}
        style={[
          formStyles.input,
          input.multiline && formStyles.multiline,
          { color: colors.text, backgroundColor: colors.surface, borderColor: error ? colors.danger : colors.border },
          style,
        ]}
      />
      {error ? (
        <AppText variant="small" color={colors.danger} accessibilityRole="alert">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="small" faint>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

/** A yes/no switch with a label (e.g. "Hide my name from the public"). */
export function SwitchRow({ label, value, onChange, hint, error, disabled }: { label: string; value: boolean; onChange: (value: boolean) => void; hint?: string; error?: string; disabled?: boolean }) {
  const colors = useColors();
  return (
    <View style={formStyles.field}>
      <Pressable
        onPress={() => !disabled && onChange(!value)}
        accessibilityRole="switch"
        accessibilityLabel={label}
        accessibilityState={{ checked: value, disabled }}
        style={formStyles.switchRow}
      >
        <AppText variant="bodyStrong" style={{ flex: 1 }}>
          {label}
        </AppText>
        <Switch
          value={value}
          onValueChange={onChange}
          disabled={disabled}
          trackColor={{ true: palette.pandan[600], false: colors.border }}
          thumbColor={palette.white}
          accessibilityElementsHidden
          importantForAccessibility="no"
        />
      </Pressable>
      {error ? (
        <AppText variant="small" color={colors.danger} accessibilityRole="alert">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="small" muted>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

/** One message for the whole form, in plain words. */
export function FormMessage({ tone = "error", children }: { tone?: "error" | "success" | "warning"; children: ReactNode }) {
  const colors = useColors();
  const look = {
    error: { bg: colors.dangerSurface, fg: colors.onDangerSurface },
    success: { bg: colors.successSurface, fg: colors.onSuccessSurface },
    warning: { bg: colors.warningSurface, fg: colors.onWarningSurface },
  }[tone];
  return (
    <View style={[formStyles.message, { backgroundColor: look.bg }]} accessibilityRole={tone === "error" ? "alert" : "summary"} accessibilityLiveRegion="polite">
      <AppText variant="small" color={look.fg}>
        {children}
      </AppText>
    </View>
  );
}

const formStyles = StyleSheet.create({
  field: { gap: 6 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: radius.control + 2, paddingHorizontal: 14, paddingVertical: 10, fontFamily: fonts.body, fontSize: 16 },
  multiline: { minHeight: 120, textAlignVertical: "top" },
  switchRow: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 44 },
  message: { borderRadius: radius.control + 2, paddingHorizontal: space.lg, paddingVertical: space.md },
});

// ---------------------------------------------------------------- chips and states

export function Chip({ label, bg, fg, icon }: { label: string; bg: string; fg: string; icon?: IconName }) {
  return (
    <View style={[chipStyles.chip, { backgroundColor: bg }]}>
      {icon ? <Ionicons name={icon} size={12} color={fg} /> : null}
      <Text style={[chipStyles.text, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** A filter button that is on or off (sector, "Near me"…). */
export function FilterChip({ label, active, onPress, icon }: { label: string; active: boolean; onPress: () => void; icon?: IconName }) {
  const colors = useColors();
  const isDark = useIsDark();
  const bg = active ? (isDark ? palette.marigold[400] : palette.gula[900]) : colors.surfaceMuted;
  const fg = active ? (isDark ? palette.gula[900] : palette.coconut) : colors.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [chipStyles.filter, { backgroundColor: bg, opacity: pressed ? 0.8 : 1 }]}
    >
      {icon ? <Ionicons name={icon} size={15} color={fg} /> : null}
      <Text style={[chipStyles.filterText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Loading({ label }: { label?: string }) {
  const colors = useColors();
  const t = useT();
  return (
    <View style={chipStyles.loading} accessibilityLabel={label ?? t("Loading…")} accessibilityRole="progressbar">
      <ActivityIndicator color={colors.accent} />
    </View>
  );
}

/** A friendly empty or error state with an optional button. */
export function EmptyState({ icon = "cafe-outline", title, message, action }: { icon?: IconName; title: string; message?: string; action?: ReactNode }) {
  const colors = useColors();
  return (
    <View style={chipStyles.empty}>
      <Ionicons name={icon} size={36} color={colors.textFaint} />
      <AppText variant="subheading" style={{ textAlign: "center" }}>
        {title}
      </AppText>
      {message ? (
        <AppText variant="small" muted style={{ textAlign: "center" }}>
          {message}
        </AppText>
      ) : null}
      {action}
    </View>
  );
}

const chipStyles = StyleSheet.create({
  chip: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  text: { fontFamily: fonts.bodyBold, fontSize: 12 },
  filter: { flexDirection: "row", alignItems: "center", gap: 6, height: 36, borderRadius: radius.pill, paddingHorizontal: 14 },
  filterText: { fontFamily: fonts.bodyBold, fontSize: 14 },
  loading: { padding: space.xxl, alignItems: "center", justifyContent: "center" },
  empty: { alignItems: "center", gap: space.sm, paddingVertical: space.xxl, paddingHorizontal: space.lg },
});
