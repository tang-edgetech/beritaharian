import { PrivacySettings } from "@/components/account/privacy-settings";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  return { title: tc(t("Privacy and your data")), robots: { index: false } };
}

export default function AccountPrivacyPage() {
  return <PrivacySettings />;
}
