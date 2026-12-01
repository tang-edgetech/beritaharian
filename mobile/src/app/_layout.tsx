import "@/lib/polyfills";

import { Figtree_400Regular, Figtree_600SemiBold, Figtree_700Bold } from "@expo-google-fonts/figtree";
import { Nunito_800ExtraBold, Nunito_900Black } from "@expo-google-fonts/nunito";
import { useFonts } from "expo-font";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { BackButton } from "@/components/back-button";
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
  const { ready } = useSession();
  const [fontsLoaded, fontError] = useFonts({ Nunito_800ExtraBold, Nunito_900Black, Figtree_400Regular, Figtree_600SemiBold, Figtree_700Bold });

  useEffect(() => {
    void session.load();
    void initPush();
  }, []);

  const shown = ready && (fontsLoaded || Boolean(fontError));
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
        <Stack.Screen name="news/[slug]" options={{ title: "Story" }} />
        <Stack.Screen name="places/[slug]" options={{ title: "Place" }} />
        <Stack.Screen name="alerts/index" options={{ title: "Alerts in Melaka" }} />
        <Stack.Screen name="alerts/[ref]" options={{ title: "Alert" }} />
        <Stack.Screen name="my-reports/index" options={{ title: "Your reports" }} />
        <Stack.Screen name="my-reports/[ref]" options={{ title: "Your report" }} />
        <Stack.Screen name="sign-in" options={{ title: "Sign in" }} />
        <Stack.Screen name="register" options={{ title: "Create account" }} />
        <Stack.Screen name="verify" options={{ title: "Check your email" }} />
        <Stack.Screen name="two-factor" options={{ title: "Two-step sign-in" }} />
        <Stack.Screen name="forgot-password" options={{ title: "Forgot password" }} />
        <Stack.Screen name="reset-password" options={{ title: "New password" }} />
        <Stack.Screen name="notifications" options={{ title: "Notifications" }} />
        <Stack.Screen name="account-privacy" options={{ title: "Privacy and your data" }} />
        <Stack.Screen name="+not-found" options={{ title: "Not found" }} />
      </Stack>
      <PushIntro />
    </ThemeProvider>
  );
}
