import { router } from "expo-router";
import { Button, EmptyState, Screen } from "@/components/ui";
import { useT } from "@/i18n";

export default function NotFoundScreen() {
  const t = useT();
  return (
    <Screen>
      <EmptyState icon="compass-outline" title={t("We couldn't find that screen")} message={t("It may have moved. Let's take you back to the news.")} action={<Button label={t("Go to the news")} onPress={() => router.replace("/")} />} />
    </Screen>
  );
}
