import { IncidentIcon } from "@/components/civic/alert-bits";
import { CompactLeadStory, RankedList } from "@/components/news/article-cards";
import Link from "@/components/site/link";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import { alertHref } from "@/lib/alert-links";
import { getAlerts } from "@/lib/alerts";
import { getArticles } from "@/lib/news";
import { ArrowRight, Map as MapIcon, Plus, Siren } from "lucide-react";

/** Sections with a top board, and the kinds of live alert that belong on it. */
const BOARDS: Record<string, { alertTypes: string[] }> = {
  traffic: { alertTypes: ["accident", "road-hazard", "flood", "streetlight"] },
};

export const hasTopBoard = (section: string) => section in BOARDS;

/**
 * The top of a section page, kept short so readers see several things at once:
 * a slim "On the Roads Now" strip (live alerts, map, report), then the lead story beside the next four.
 */
export async function SectionTopBoard({ section }: { section: string }) {
  const board = BOARDS[section];
  if (!board) return null;
  const [page, alerts, t, tc] = await Promise.all([getArticles({ category: section, sort: "newest" }), getAlerts({ state: "active" }, 30), getServerT(), getServerTitleCase()]);
  const stories = page?.data ?? [];
  const live = (alerts?.data ?? []).filter((a) => a.type && board.alertTypes.includes(a.type.slug)).slice(0, 6);
  if (!stories.length && !live.length) return null;
  const [lead, ...rest] = stories;

  return (
    <section className="section-top-board flex flex-col gap-4" aria-label={tc(t("Top stories"))}>
      <div className="road-now flex flex-col gap-2.5 rounded-card border border-satay-500/40 bg-gula-50 px-4 py-3 dark:bg-gula-900">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h2 className="inline-flex items-center gap-2 text-xs font-black tracking-widest text-satay-700 uppercase dark:text-satay-400">
            <Siren className="size-4" aria-hidden />
            {tc(t("On the roads now"))}
          </h2>
          {live.length ? null : <p className="min-w-0 flex-1 basis-64 text-sm text-santan-600 dark:text-santan-300">{t("No road alerts right now. If you see a crash, flood or hazard, report it so others can avoid it.")}</p>}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Link href="/alerts" className="inline-flex h-8 items-center gap-1 px-1 text-sm font-bold text-satay-700 hover:underline dark:text-satay-400">
              {tc(t("All alerts"))}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link href="/map" title={tc(t("Map"))} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-santan-300 px-3 text-sm font-bold text-gula-900 hover:bg-santan-100 dark:border-santan-700 dark:text-coconut dark:hover:bg-santan-800">
              <MapIcon className="size-4" aria-hidden />
              {tc(t("Map"))}
            </Link>
            <Link href="/report" className="inline-flex h-8 items-center gap-1.5 rounded-full bg-satay-500 px-3 text-sm font-bold text-white hover:bg-satay-600">
              <Plus className="size-4" aria-hidden />
              {tc(t("Report a road problem"))}
            </Link>
          </div>
        </div>
        {live.length ? (
          <ul className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {live.map((a) => (
              <li key={a.ref} className="min-w-0">
                <Link href={alertHref(a.ref)} className="flex min-w-0 items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-gula-900 hover:underline dark:bg-santan-950 dark:text-coconut">
                  <IncidentIcon icon={a.type?.icon} className="size-4 shrink-0 text-satay-700 dark:text-satay-400" />
                  <span className="truncate">{a.title}</span>
                  {a.area ? <span className="shrink-0 text-xs font-normal text-santan-500">· {a.area.name}</span> : null}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {lead ? (
        <div className={`grid gap-6 ${rest.length ? "lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]" : ""}`}>
          <CompactLeadStory article={lead} />
          {rest.length ? <RankedList articles={rest.slice(0, 4)} title={tc(t("Latest"))} subtitle={tc(t("on the roads"))} /> : null}
        </div>
      ) : null}
    </section>
  );
}
