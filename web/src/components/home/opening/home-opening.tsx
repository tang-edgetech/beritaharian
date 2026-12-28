import { PillLink } from "@/components/design/buttons";
import Link from "@/components/site/link";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import { alertHref } from "@/lib/alert-links";
import { getAlerts } from "@/lib/alerts";
import { articleHref } from "@/lib/news";
import type { PublicArticle } from "@cendol/api-client";
import { Siren } from "lucide-react";
import { Suspense, type ReactNode } from "react";
import { CendolBowl, FloatingBits } from "./cendol-bowl";
import { OPENING_SCRIPT } from "./when-to-show";
import { HideTodayCheckbox, OpeningScene } from "./opening-scene";

/** Where "Hide for Today" goes: the top story right under the scene. */
export const TOP_STORY_ID = "top-story";

/**
 * The start of a visit: "Apa cerita, Melaka?" and a bowl of cendol open into News, Alerts and Makan as the reader
 * scrolls. The newest alert and the Hide for Today box stay on screen all the time.
 */
export async function HomeOpening({ story }: { story: PublicArticle }) {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  const ticker = [tc(t("Checked before posting")), tc(t("Floods")), tc(t("Road closures")), tc(t("Food")), tc(t("Local businesses"))];
  return (
    <>
      <OpeningScene label={t("Welcome to Cendol Satay")}>
        <div data-stage className="opening-stage sticky top-16 h-[calc(100svh-8rem)] min-h-96 overflow-hidden bg-marigold-400 text-gula-900 md:top-27 md:h-[calc(100svh-6.75rem)]">
          {/* "Apa" starts in the middle of the screen: 0.79em is half its width */}
          <p data-giant lang="ms" className="opening-giant headline absolute top-[38%] left-1/2 -ml-[0.79em] w-max -translate-y-3/5 text-[clamp(5.75rem,18vw,19rem)] leading-none whitespace-nowrap sm:top-[36%]">
            Apa cerita, <span data-giant-end className="inline-block">Melaka?</span>
          </p>
          <div className="opening-bowl absolute top-[62%] left-1/2 w-[min(44svh,66vw)] sm:top-[66%] -translate-1/2">
            <div data-bowl>
              <CendolBowl className="w-full" />
            </div>
          </div>
          <div className="opening-ticker absolute inset-x-0 bottom-0 overflow-hidden border-y-2 border-gula-900 py-2 font-bold whitespace-nowrap" aria-hidden>
            <div className="w-max animate-marquee">
              {Array.from({ length: 8 }, (_, copy) => (
                <span key={copy}>
                  {ticker.map((word) => (
                    <span key={word} className="mr-4">
                      {word} <span className="ml-3">✦</span>
                    </span>
                  ))}
                </span>
              ))}
            </div>
          </div>

          <div data-dark className="opening-dark absolute inset-0 bg-radial-[at_50%_40%] from-gula-800 to-santan-950 to-75% text-coconut [clip-path:circle(0%_at_50%_64%)]">
            <FloatingBits className="absolute inset-0 size-full" />
            <Panel word={tc(t("News"))}>
              <p lang={story.lang}>{story.title}</p>
              <PillLink href={articleHref(story)} size="lg">{tc(t("Read the story"))}</PillLink>
            </Panel>
            <Panel word={tc(t("Alerts"))}>
              <Suspense fallback={null}>
                <AlertWords />
              </Suspense>
              <PillLink href="/alerts" size="lg">{tc(t("See live alerts"))}</PillLink>
            </Panel>
            <Panel word={t("Makan")}>
              <p>{t("Find food, shops and services open around you.")}</p>
              <PillLink href="/business" size="lg">{tc(t("Find a business"))}</PillLink>
            </Panel>
          </div>

          <HideTodayCheckbox nextId={TOP_STORY_ID} className="opening-hide absolute top-3 right-3 sm:top-5 sm:right-6">
            {tc(t("Hide for today"))}
          </HideTodayCheckbox>
          <Suspense fallback={null}>
            <AlertPill />
          </Suspense>
        </div>
      </OpeningScene>
      <script dangerouslySetInnerHTML={{ __html: OPENING_SCRIPT }} />
    </>
  );
}

function Panel({ word, children }: { word: string; children: ReactNode }) {
  return (
    <div data-panel className="opening-panel invisible absolute inset-0 flex flex-col items-center justify-center gap-5 px-5 pb-14 text-center perspective-distant">
      <h2 data-panel-word className="headline text-[clamp(5.25rem,21vw,20rem)] leading-none">
        {word}
      </h2>
      <div data-panel-rest className="flex max-w-xl flex-col items-center gap-5 text-lg font-semibold text-balance sm:text-2xl">
        {children}
      </div>
    </div>
  );
}

/** The most serious active alert, shared by the panel and the pill. */
const topAlert = () => getAlerts({ state: "active" }, 3, "severity");

async function AlertWords() {
  const [page, t] = await Promise.all([topAlert(), getServerT()]);
  const alert = page?.data[0];
  // "nothing" is only said when we really asked
  return <p>{alert ? alert.title : page ? t("No active alerts right now.") : t("Floods, road closures and more around you, checked by our team.")}</p>;
}

async function AlertPill() {
  const [page, t] = await Promise.all([topAlert(), getServerT()]);
  const alert = page?.data[0];
  if (!alert) return null;
  return (
    <Link href={alertHref(alert.ref)} className="opening-alert absolute bottom-14 left-3 inline-flex min-h-11 max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-full bg-alert-600 px-5 text-sm font-bold text-white hover:bg-alert-800 sm:left-6">
      <Siren className="size-4 shrink-0" aria-hidden />
      <span className="truncate">{t("Live alert: {title}", { title: alert.title })}</span>
    </Link>
  );
}
