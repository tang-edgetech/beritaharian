import type { RichTextNode } from "@cendol/api-client";
import { Image } from "expo-image";
import type { ReactNode } from "react";
import { StyleSheet, Text, View, type TextStyle } from "react-native";
import { mediaUrl } from "@/lib/config";
import { openLink } from "@/lib/links";
import { fonts, palette, radius, space, useColors, type ThemeColors } from "@/lib/theme";
import { AppText } from "./ui";

/*
  Draws a story's body (the editor's ProseMirror JSON) with native views.
  Only the node types the website draws are handled (see web/src/components/news/rich-text.tsx);
  anything else is skipped, and no HTML is ever run.
*/

export function RichText({ doc }: { doc: RichTextNode | null | undefined }) {
  const colors = useColors();
  if (!doc?.content?.length) return null;
  return <View style={styles.body}>{doc.content.map((node, i) => renderBlock(node, i, colors))}</View>;
}

function inline(nodes: RichTextNode[] | undefined, colors: ThemeColors): ReactNode[] {
  return (nodes ?? []).map((node, i) => {
    if (node.type === "hardBreak") return "\n";
    if (node.type !== "text") return null;
    const style: TextStyle[] = [];
    let href: string | null = null;
    for (const mark of node.marks ?? []) {
      if (mark.type === "bold") style.push(styles.bold);
      else if (mark.type === "italic") style.push(styles.italic);
      else if (mark.type === "strike") style.push(styles.strike);
      else if (mark.type === "link") {
        const value = String(mark.attrs?.href ?? "");
        if (/^https?:\/\//i.test(value)) href = value;
      }
    }
    if (href) {
      const target = href;
      return (
        <Text key={i} style={[...style, styles.link, { color: colors.link }]} onPress={() => void openLink(target)} accessibilityRole="link">
          {node.text}
        </Text>
      );
    }
    return (
      <Text key={i} style={style}>
        {node.text}
      </Text>
    );
  });
}

function renderBlock(node: RichTextNode, key: number, colors: ThemeColors, listMarker?: string): ReactNode {
  switch (node.type) {
    case "paragraph":
      if (!node.content?.length) return null;
      return (
        <AppText key={key} style={styles.paragraph}>
          {listMarker ? <Text style={styles.marker}>{listMarker} </Text> : null}
          {inline(node.content, colors)}
        </AppText>
      );
    case "heading":
      return (
        <AppText key={key} variant={node.attrs?.level === 3 ? "subheading" : "heading"} accessibilityRole="header" style={styles.heading}>
          {inline(node.content, colors)}
        </AppText>
      );
    case "bulletList":
    case "orderedList": {
      const start = Number(node.attrs?.start ?? 1);
      return (
        <View key={key} style={styles.list}>
          {(node.content ?? []).map((item, i) => (
            <View key={i} style={styles.listItem}>
              <AppText style={styles.marker}>{node.type === "orderedList" ? `${start + i}.` : "•"}</AppText>
              <View style={{ flex: 1, gap: space.sm }}>{(item.content ?? []).map((child, j) => renderBlock(child, j, colors))}</View>
            </View>
          ))}
        </View>
      );
    }
    case "blockquote":
      return (
        <View key={key} style={[styles.quote, { borderLeftColor: palette.marigold[400] }]}>
          {(node.content ?? []).map((child, i) => renderBlock(child, i, colors))}
        </View>
      );
    case "horizontalRule":
      return <View key={key} style={[styles.rule, { backgroundColor: colors.border }]} />;
    case "image": {
      const src = mediaUrl(String(node.attrs?.src ?? ""));
      if (!src) return null;
      const alt = String(node.attrs?.alt ?? "");
      return (
        <View key={key} style={styles.figure}>
          <Image source={{ uri: src }} style={[styles.image, { backgroundColor: colors.surfaceMuted }]} contentFit="cover" accessible={Boolean(alt)} accessibilityLabel={alt || undefined} />
          {node.attrs?.title ? (
            <AppText variant="small" faint>
              {String(node.attrs.title)}
            </AppText>
          ) : null}
        </View>
      );
    }
    default:
      return null;
  }
}

const styles = StyleSheet.create({
  body: { gap: space.lg },
  paragraph: { fontSize: 18, lineHeight: 29 },
  heading: { marginTop: space.sm },
  bold: { fontFamily: fonts.bodyBold },
  italic: { fontStyle: "italic" },
  strike: { textDecorationLine: "line-through" },
  link: { textDecorationLine: "underline", fontFamily: fonts.bodySemibold },
  list: { gap: space.sm },
  listItem: { flexDirection: "row", gap: space.sm },
  marker: { fontSize: 18, lineHeight: 29, minWidth: 18 },
  quote: { borderLeftWidth: 4, paddingLeft: space.lg, gap: space.sm },
  rule: { height: 1, marginVertical: space.sm },
  figure: { gap: space.xs },
  image: { width: "100%", aspectRatio: 3 / 2, borderRadius: radius.card },
});
