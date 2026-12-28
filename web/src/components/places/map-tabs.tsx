import Link from "@/components/site/link";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import { Landmark, List, Map as MapIcon } from "lucide-react";

/** The three views under Map, each with its own address: the full map, everything as a list, and only the sights. */
export async function MapTabs({ current }: { current: "list" | "sights" }) {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  const tabs = [
    { key: "map", href: "/map", label: t("Map"), icon: MapIcon },
    { key: "list", href: "/map/list", label: t("List view"), icon: List },
    { key: "sights", href: "/map/sights", label: t("Sights"), icon: Landmark },
  ];
  return (
    <nav className="map-tabs" aria-label={t("Map views")}>
      <ul className="grid grid-cols-3 gap-1 rounded-full bg-santan-100 p-1 sm:inline-grid dark:bg-santan-900">
        {tabs.map(({ key, href, label, icon: Icon }) => (
          <li key={key}>
            <Link
              href={href}
              aria-current={key === current ? "page" : undefined}
              className={`map-tab inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full px-3 text-sm font-bold whitespace-nowrap ${key === current ? "is-active bg-gula-900 text-coconut dark:bg-marigold-400 dark:text-gula-900" : "hover:bg-santan-200 dark:hover:bg-santan-800"}`}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              {tc(label)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
