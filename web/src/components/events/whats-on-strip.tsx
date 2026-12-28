import { EventPostCard } from "@/components/events/event-cards";
import { ScrollEffect } from "@/components/motion/scroll-effect";
import { SectionTitle } from "@/components/design/section-title";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import { getEvents } from "@/lib/events";
import type { EventCard } from "@cendol/api-client";

/**
 * Upcoming events as blog cards; phones swipe through them. On the home page it shows the next four in Melaka;
 * (`big`: two to a row, drifting apart as the page moves);
 * on a business page it shows that business's own (passed in), under a heading that names it.
 */
export async function WhatsOnStrip({ events, title, moreHref = "/events", id = "whats-on", narrow = false, big = false }: { events?: EventCard[]; title?: string; moreHref?: string; id?: string; narrow?: boolean; big?: boolean }) {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  const list = events ?? (await getEvents({ when: "upcoming", perPage: 4 }))?.data ?? [];
  if (!list.length) return null;
  const cards = (
    <ul className={`no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 py-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 ${big ? "sm:gap-8 sm:pb-10" : "sm:gap-5"} ${narrow || big ? "" : "lg:grid-cols-4"}`}>
      {list.slice(0, 4).map((e) => (
        <li key={e.id} className={`min-w-0 shrink-0 snap-start sm:w-auto ${list.length > 1 ? "w-4/5" : "w-full"}`}>
          <EventPostCard event={e} />
        </li>
      ))}
    </ul>
  );
  return (
    <section className="whats-on flex flex-col gap-5" aria-labelledby={`${id}-title`}>
      <SectionTitle id={`${id}-title`} href={moreHref} more={tc(t("All events"))}>
        {title ?? tc(t("What's on"))}
      </SectionTitle>
      {big ? <ScrollEffect effect="drift">{cards}</ScrollEffect> : cards}
    </section>
  );
}
