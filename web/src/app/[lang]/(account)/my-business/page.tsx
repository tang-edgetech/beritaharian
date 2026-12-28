import { MyBusinesses } from "@/components/business/my-businesses";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  return { title: tc(t("Places you manage")), robots: { index: false } };
}

export default function MyBusinessPage() {
  return <MyBusinesses />;
}
