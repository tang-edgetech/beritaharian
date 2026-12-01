import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router/js-tabs";
import type { ComponentProps } from "react";
import type { ColorValue } from "react-native";
import { fonts, useColors } from "@/lib/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

function tabIcon(on: IconName, off: IconName) {
  return function TabIcon({ focused, color, size }: { focused: boolean; color: ColorValue; size: number }) {
    return <Ionicons name={focused ? on : off} size={size} color={color as string} />;
  };
}

/** Bottom tabs, as in the Peta Melaka phone layout: News · Map · Report · Account. */
export default function TabsLayout() {
  const colors = useColors();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: fonts.displayBlack, fontSize: 20 },
        headerShadowVisible: false,
        tabBarActiveTintColor: colors.link,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarLabelStyle: { fontFamily: fonts.bodyBold, fontSize: 12 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "News", headerTitle: "Cendol Satay", tabBarIcon: tabIcon("newspaper", "newspaper-outline") }} />
      <Tabs.Screen name="map" options={{ title: "Map", headerTitle: "Peta Melaka", tabBarIcon: tabIcon("map", "map-outline") }} />
      <Tabs.Screen name="report" options={{ title: "Report", headerTitle: "Report something", tabBarIcon: tabIcon("megaphone", "megaphone-outline") }} />
      <Tabs.Screen name="account" options={{ title: "Account", headerTitle: "Your account", tabBarIcon: tabIcon("person-circle", "person-circle-outline") }} />
    </Tabs>
  );
}
