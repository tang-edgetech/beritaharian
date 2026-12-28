import "@/lib/polyfills";

import { Figtree_400Regular, Figtree_600SemiBold, Figtree_700Bold } from "@expo-google-fonts/figtree";
import { Nunito_800ExtraBold, Nunito_900Black } from "@expo-google-fonts/nunito";
import { useFonts } from "expo-font";
import { useLocales } from "expo-localization";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { AlertCheckIn } from "@/components/alert-check-in";
import { BackButton } from "@/components/back-button";
import { language, useLanguage, useT } from "@/i18n";
import { saveAccountLanguage } from "@/lib/api";
import { AppError } from "@/components/app-error";
import { PushIntro } from "@/components/push-intro";
import { installCrashReporter } from "@/lib/error-report";
import { initPush, listenForTaps } from "@/lib/push";
import { session, useSession } from "@/lib/session";
import { fonts, useColors, useIsDark } from "@/lib/theme";

void SplashScreen.preventAutoHideAsync().catch(() => undefined);
installCrashReporter();

/** Expo Router shows this when a screen crashes. */
export { AppError as ErrorBoundary };

export default function RootLayout() {
  const isDark = useIsDark();
  const colors = useColors();
  const { ready, token } = useSession();
  const { ready: languageReady, lang } = useLanguage();
  const t = useT();
  const phoneLanguage = useLocales()[0]?.languageCode;
  const [fontsLoaded, fontError] = useFonts({ Nunito_800ExtraBold, Nunito_900Black, Figtree_400Regular, Figtree_600SemiBold, Figtree_700Bold });

  useEffect(() => {
    void session.load();
    void language.load();
    void initPush();
  }, []);

  useEffect(() => language.phoneChanged(phoneLanguage), [phoneLanguage]);

  // signed-in readers get emails and push notifications in the language they use the app in
  useEffect(() => {
    if (ready && languageReady && token) void saveAccountLanguage(lang);
  }, [ready, languageReady, token, lang]);

  const shown = ready && languageReady && (fontsLoaded || Boolean(fontError));
  useEffect(() => {
    if (!shown) return;
    void SplashScreen.hideAsync().catch(() => undefined);
    return listenForTaps();
  }, [shown]);

  if (!shown) return null;

  const base = isDark ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: { ...base.colors, background: colors.background, card: colors.surface, text: colors.text, border: colors.border, primary: colors.accent },
  };

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={isDark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          headerTitleStyle: { fontFamily: fonts.displayBlack },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.background },
          headerLeft: () => <BackButton />,
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="news/[slug]" options={{ title: t("Story") }} />
        <Stack.Screen name="news/section/[slug]" options={{ title: t("News") }} />
        <Stack.Screen name="news/topic/[slug]" options={{ title: t("Topic") }} />
        <Stack.Screen name="search" options={{ title: t("Search") }} />
        <Stack.Screen name="places/[slug]" options={{ title: t("Place") }} />
        <Stack.Screen name="alerts/index" options={{ title: t("Alerts in Melaka") }} />
        <Stack.Screen name="alerts/[ref]" options={{ title: t("Alert") }} />
        <Stack.Screen name="my-reports/index" options={{ title: t("Your reports") }} />
        <Stack.Screen name="my-reports/[ref]" options={{ title: t("Your report") }} />
        <Stack.Screen name="sign-in" options={{ title: t("Sign in") }} />
        <Stack.Screen name="register" options={{ title: t("Create account") }} />
        <Stack.Screen name="verify" options={{ title: t("Check your email") }} />
        <Stack.Screen name="two-factor" options={{ title: t("Two-step sign-in") }} />
        <Stack.Screen name="forgot-password" options={{ title: t("Forgot password") }} />
        <Stack.Screen name="reset-password" options={{ title: t("New password") }} />
        <Stack.Screen name="notifications" options={{ title: t("Notifications") }} />
        <Stack.Screen name="account-privacy" options={{ title: t("Privacy and your data") }} />
        <Stack.Screen name="language" options={{ title: "Language / Bahasa / 语言" }} />
        <Stack.Screen name="+not-found" options={{ title: t("Not found") }} />
      </Stack>
      <AlertCheckIn />
      <PushIntro />
    </ThemeProvider>
  );
}
