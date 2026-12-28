"use client";

import { errorMessage, FormMessage } from "@/components/account/auth-ui";
import { ListingForm } from "./listing-form";
import { PhotosPanel } from "./photos-panel";
import { EventsPanel } from "./events-panel";
import { ReviewsPanel } from "./reviews-panel";
import { InvoicesPanel } from "./invoices-panel";
import { PlanPanel } from "./plan-panel";
import { PromotePanel } from "./promote-panel";
import { StatsPanel } from "./stats-panel";
import { WEBSITE_VIEWS, WebsitePanel } from "./website/website-panel";
import { readerApi, requireReader } from "@/lib/auth";
import { businessHref } from "@/lib/place-links";
import type { BusinessFull } from "@cendol/api-client";
import { ArrowLeft, ExternalLink } from "lucide-react";
import Link from "@/components/site/link";
import { useT, useTitleCase } from "@/i18n/client";
import { notFound, useParams, useRouter } from "@/i18n/navigation";
import { msg } from "@/i18n/translate";
import { useCallback, useEffect, useRef, useState } from "react";

const TABS = [
  { key: "listing", label: msg("Details & hours") },
  { key: "photos", label: msg("Photos") },
  { key: "reviews", label: msg("Reviews") },
  { key: "events", label: msg("Events") },
  { key: "plan", label: msg("Plan") },
  { key: "website", label: msg("Website") },
  { key: "promote", label: msg("Promote") },
  { key: "invoices", label: msg("Invoices") },
  { key: "stats", label: msg("Stats") },
] as const;

/** The owner's tools for one place. Each tab is its own address (see app/my-business/[id]/[tab]). */
export function BusinessTab({ section = "website" }: { section?: "website" | "events" } = {}) {
  const params = useParams<{ id: string; tab?: string; view?: string }>();
  const { id } = params;
  // /my-business/{id}/website/{view} is part of the Website tab
  const view = params.view ?? "";
  const tab = params.tab ?? (params.view !== undefined ? section : "");
  // events take any view: "new" or an event id
  const knownView = tab === "events" || WEBSITE_VIEWS.some((v) => v.key === view);
  const router = useRouter();
  const t = useT();
  const tc = useTitleCase();
  const [place, setPlace] = useState<BusinessFull | null>(null);
  const [error, setError] = useState<string | null>(null);
  const current = TABS.find((item) => item.key === tab);
  const tabsRef = useRef<HTMLElement>(null);

  const load = useCallback(() => {
    readerApi
      .get<{ data: BusinessFull }>(`me/businesses/${id}`)
      .then((r) => setPlace(r.data))
      .catch((e) => setError(errorMessage(e)));
  }, [id]);

  useEffect(() => {
    if (requireReader(router, `/my-business/${id}/${tab}${view ? `/${view}` : ""}`)) return;
    load();
  }, [router, id, tab, view, load]);

  // on a phone the tab row scrolls sideways: keep the open tab in view
  useEffect(() => {
    tabsRef.current?.querySelector("[aria-current=page]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [tab, place]);

  if (!current || !knownView) notFound();

  return (
    <div className="business-page site-container flex flex-col gap-5 py-6">
      <Link href="/my-business" className="back-link inline-flex items-center gap-1 self-start text-sm font-semibold text-santan-600 hover:underline dark:text-santan-300">
        <ArrowLeft className="size-4" aria-hidden />
        {tc(t("Places you manage"))}
      </Link>
      {error ? <FormMessage>{error}</FormMessage> : null}
      {!place && !error ? <div className="h-64 animate-pulse rounded-card bg-santan-100 dark:bg-santan-900" aria-busy /> : null}
      {place ? (
        <>
          <header className="flex flex-col gap-2">
            <h1 className="page-heading">{place.name}</h1>
            {place.status === "active" ? (
              <Link href={businessHref(place.slug)} className="inline-flex items-center gap-1 self-start text-sm font-bold text-pandan-700 hover:underline dark:text-pandan-300">
                {tc(t("See your public page"))}
                <ExternalLink className="size-3.5" aria-hidden />
              </Link>
            ) : (
              <p className="rounded-xl bg-marigold-50 px-4 py-2 text-sm dark:bg-gula-900">
                {place.status === "pending"
                  ? t("Waiting for a moderator to approve this place. You can get it ready in the meantime.")
                  : place.moderation_note
                    ? t("This place is off the map: {note}", { note: place.moderation_note })
                    : t("This place is off the map.")}
              </p>
            )}
          </header>
          <nav ref={tabsRef} className="route-tabs flex gap-1 overflow-x-auto border-b border-santan-200 dark:border-santan-800" aria-label={t("Manage this place")}>
            {TABS.map((item) => (
              <Link
                key={item.key}
                href={`/my-business/${id}/${item.key}`}
                aria-current={item.key === tab ? "page" : undefined}
                className={`route-tab -mb-px inline-flex h-11 shrink-0 items-center border-b-2 px-3 text-sm font-bold whitespace-nowrap ${item.key === tab ? "is-active border-gula-900 text-gula-900 dark:border-marigold-400 dark:text-coconut" : "border-transparent text-santan-500 hover:text-gula-900 dark:hover:text-coconut"}`}
              >
                {tc(t(item.label))}
              </Link>
            ))}
          </nav>
          {tab === "listing" ? (
            <ListingForm key={place.id} place={place} onSaved={load} />
          ) : tab === "photos" ? (
            <PhotosPanel place={place} onChanged={load} />
          ) : tab === "plan" ? (
            <PlanPanel placeId={place.id} />
          ) : tab === "promote" ? (
            <PromotePanel place={place} />
          ) : tab === "invoices" ? (
            <InvoicesPanel placeId={place.id} />
          ) : tab === "website" ? (
            <WebsitePanel placeId={place.id} view={view} />
          ) : tab === "events" ? (
            <EventsPanel place={place} view={view} />
          ) : tab === "stats" ? (
            <StatsPanel placeId={place.id} />
          ) : (
            <ReviewsPanel placeId={place.id} />
          )}
        </>
      ) : null}
    </div>
  );
}
