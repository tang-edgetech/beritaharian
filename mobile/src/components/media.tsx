import type { MediaItem } from "@cendol/api-client";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { mediaUrl } from "@/lib/config";
import { useColors } from "@/lib/theme";

/** A picture from the API's media library, in the size that fits, with its alt text for screen readers. */
export function MediaImage({ media, size = "card", style }: { media: MediaItem | null | undefined; size?: "thumb" | "card" | "large"; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  const uri = media ? mediaUrl(media[size] ?? media.card ?? media.large ?? media.thumb) : null;
  if (!uri) {
    return (
      <View style={[styles.placeholder, { backgroundColor: colors.surfaceMuted }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Ionicons name="image-outline" size={28} color={colors.textFaint} />
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      style={[styles.image, { backgroundColor: colors.surfaceMuted }, style as object]}
      contentFit="cover"
      transition={150}
      accessible={Boolean(media?.alt)}
      accessibilityLabel={media?.alt || undefined}
    />
  );
}

const styles = StyleSheet.create({
  image: { width: "100%" },
  placeholder: { width: "100%", alignItems: "center", justifyContent: "center" },
});
