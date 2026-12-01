import { router } from "expo-router";
import { Button, EmptyState, Screen } from "@/components/ui";

export default function NotFoundScreen() {
  return (
    <Screen>
      <EmptyState icon="compass-outline" title="We couldn't find that screen" message="It may have moved. Let's take you back to the news." action={<Button label="Go to the news" onPress={() => router.replace("/")} />} />
    </Screen>
  );
}
