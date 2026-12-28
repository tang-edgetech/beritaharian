import { IconRow } from "@/components/design/icon-row";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import { getCategories, sectionHref } from "@/lib/news";
import { Building2, CalendarDays, Car, CloudRain, Newspaper, Store, Tag, Users, Utensils, type LucideIcon } from "lucide-react";

/** Icons of the sections we start with; a section staff add later gets a tag. */
const ICONS: Record<string, LucideIcon> = { local: Building2, traffic: Car, food: Utensils, events: CalendarDays, business: Store, community: Users, weather: CloudRain };

/** The top of every News page: a big headline, one line about it, and all sections one tap away. */
export async function NewsHeader({ title, lead, active }: { title: string; lead?: string | null; active: "latest" | (string & {}) }) {
  const [t, tc, categories] = await Promise.all([getServerT(), getServerTitleCase(), getCategories()]);
  return (
    <header className="news-header flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="headline text-4xl text-gula-900 sm:text-5xl dark:text-coconut">{title}</h1>
        {lead ? <p className="page-lead">{lead}</p> : null}
      </div>
      <IconRow
        label={t("News sections")}
        items={[
          { key: "latest", href: "/news", label: tc(t("Latest")), icon: <Newspaper aria-hidden />, active: active === "latest" },
          ...categories.map((c) => {
            const Icon = ICONS[c.slug] ?? Tag;
            return { key: c.slug, href: sectionHref(c.slug), label: tc(c.name), icon: <Icon aria-hidden />, active: active === c.slug };
          }),
        ]}
      />
    </header>
  );
}
