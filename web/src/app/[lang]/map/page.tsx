import { MapExplorer } from "@/components/places/map-explorer";
import { alternatesFor } from "@/i18n/config";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import { getAlertPins } from "@/lib/alerts";
import { getPins, getSectors } from "@/lib/places";
import type { Metadata } from "next";
import { Suspense } from "react";

export async function generateMetadata(): Promise<Metadata> {
  const [t, tc, lang] = await Promise.all([getServerT(), getServerTitleCase(), getLang()]);
  return {
    title: tc(t("Map of Melaka")),
    description: t("Every place on Cendol Satay and the active alerts in Melaka on one map, with near me on your phone."),
    alternates: alternatesFor(lang, "/map"),
  };
}

export default async function MapPage() {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  return (
    <>
      <h1 className="sr-only">{tc(t("Map of places in Melaka"))}</h1>
      <Suspense fallback={<div className="h-[calc(100dvh-7.5rem)] animate-pulse bg-santan-100 dark:bg-santan-900" aria-busy />}>
        <Body />
      </Suspense>
    </>
  );
}

async function Body() {
  const [sectors, pins, alerts] = await Promise.all([getSectors(), getPins({}), getAlertPins({ state: "active" })]);
  return <MapExplorer sectors={sectors} pins={pins} alerts={alerts} />;
}
