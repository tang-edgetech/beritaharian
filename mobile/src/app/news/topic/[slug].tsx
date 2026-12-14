import { Stack, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { StoryList } from "@/components/story-list";
import { useT } from "@/i18n";
import { useApi } from "@/lib/use-api";

/** Every story with one topic (#banjir, #Jalan Parameswara…), newest first. */
export default function TopicScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const t = useT();
  const tag = useApi<{ data: { name: string; slug: string } }>(slug ? `public/tags/${encodeURIComponent(slug)}` : null);
  const query = useMemo(() => (slug ? { tag: slug } : null), [slug]);
  const name = tag.data?.data.name;

  return (
    <>
      <Stack.Screen options={{ title: name ? `#${name}` : t("Topic") }} />
      <StoryList query={query} empty={{ title: tag.notFound ? t("Topic not found") : t("No stories here yet"), message: t("New stories in this section will show here.") }} />
    </>
  );
}
