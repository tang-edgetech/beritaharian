import { DayRow } from "@/components/design/day-row";
import { getLang, getServerT, getServerTitleCase } from "@/i18n/server";
import { plural } from "@/i18n/translate";
import { eventsAddress, type EventFilters } from "@/lib/event-links";
import { formatDay, formatWeekday, melakaDay } from "@/lib/format";
import type { EventFront } from "@cendol/api-client";

/** The next seven days on Events; each opens what's on that day. */
export async function EventDays({ days, chosen, filters = {} }: { days: EventFront["days"]; chosen?: string; /** kept when another day is picked */ filters?: EventFilters }) {
  const [t, tc, lang] = await Promise.all([getServerT(), getServerTitleCase(), getLang()]);
  return (
    <DayRow
      label={t("Choose a day")}
      dot="bg-gula-600 dark:bg-marigold-400"
      items={days.map((day, index) => {
        const when = melakaDay(day.date);
        return {
          key: day.date,
          top: index === 0 ? tc(t("Today")) : formatWeekday(when, lang),
          day: Number(day.date.slice(8)),
          count: day.count,
          active: chosen === day.date,
          title: `${formatDay(when, lang)}: ${plural(t, day.count, "{count} event", "{count} events")}`,
          href: eventsAddress({ ...filters, date: day.date, page: 1 }),
        };
      })}
    />
  );
}
