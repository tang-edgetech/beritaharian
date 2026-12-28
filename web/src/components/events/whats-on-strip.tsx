import { EventPostCard } from "@/components/events/event-cards";
import Link from "@/components/site/link";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import { getEvents } from "@/lib/events";
import type { EventCard } from "@cendol/api-client";
import { ArrowRight, CalendarClock } from "lucide-react";

/**
 * Upcoming events as blog cards. On the home page it shows the next four in Melaka;
 * on a business page it shows that business's own (passed in), under a heading that names it.
 */
export async function WhatsOnStrip({ events, title, moreHref = "/events", id = "whats-on", narrow = false }: { events?: EventCard[]; title?: string; moreHref?: string; id?: string; narrow?: boolean }) {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  const list = events ?? (await getEvents({ when: "upcoming", perPage: 4 }))?.data ?? [];
  if (!list.length) return null;
  return (
    <section className="whats-on flex flex-col gap-5" aria-labelledby={`${id}-title`}>
      <div className="flex items-end justify-between gap-4 border-b-2 border-gula-900 pb-2 dark:border-santan-200">
        <h2 id={`${id}-title`} className="inline-flex items-center gap-2 font-display text-2xl font-black text-gula-900 dark:text-coconut">
          <CalendarClock className="size-6 text-gula-600 dark:text-marigold-400" aria-hidden />
          {title ?? tc(t("What's on"))}
        </h2>
        <Link href={moreHref} className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-pandan-700 hover:underline dark:text-pandan-300">
          {tc(t("All events"))}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
      <ul className={`grid gap-5 sm:grid-cols-2 ${narrow ? "" : "lg:grid-cols-4"}`}>
        {list.slice(0, 4).map((e) => (
          <li key={e.id}>
            <EventPostCard event={e} />
          </li>
        ))}
      </ul>
    </section>
  );
}
