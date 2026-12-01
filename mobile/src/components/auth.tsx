import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";
import { device } from "@/lib/device";
import { space } from "@/lib/theme";
import { AppText, Card, Screen } from "./ui";

/** The card every sign-in screen sits in (title, short lead, form, footer), like the website's AuthCard. */
export function AuthScreen({ title, lead, children, footer }: { title: string; lead?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Screen>
        <Card>
          <View style={{ gap: space.xs }}>
            <AppText variant="title" accessibilityRole="header">
              {title}
            </AppText>
            {lead ? <AppText muted>{lead}</AppText> : null}
          </View>
          {children}
        </Card>
        {footer ? <View style={{ alignItems: "center", gap: space.sm }}>{footer}</View> : null}
      </Screen>
    </KeyboardAvoidingView>
  );
}

/** What the API is told this sign-in is, so it shows in "Where you're signed in". */
export const deviceName = () => device.name;
