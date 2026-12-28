"use client";

import Link from "@/components/site/link";
import { useT, useTitleCase } from "@/i18n/client";
import { usePathname } from "@/i18n/navigation";
import { businessHref } from "@/lib/place-links";
import { Info, MapPinned, Megaphone, Star } from "lucide-react";

/** The parts of a business's page, each with its own address. On phones the four sit side by side under their icons. */
export function BusinessTabs({ slug, name, reviews, branches, news }: { slug: string; name: string; reviews: number; branches: number; news: number }) {
  const t = useT();
  const tc = useTitleCase();
  const path = usePathname();
  const tabs = [
    { href: businessHref(slug), label: t("Overview"), icon: Info, count: 0 },
    { href: businessHref(slug, "reviews"), label: t("Reviews"), icon: Star, count: reviews },
    { href: businessHref(slug, "branches"), label: branches > 1 ? t("Branches & map") : t("Hours & map"), icon: MapPinned, count: branches > 1 ? branches : 0 },
    { href: businessHref(slug, "news"), label: t("News & events"), icon: Megaphone, count: news },
  ];
  return (
    <nav className="business-tabs border-b-2 border-gula-900 dark:border-santan-200" aria-label={t("About {name}", { name })}>
      <ul className="grid grid-cols-4 gap-1 sm:flex">
        {tabs.map(({ href, label, icon: Icon, count }) => {
          const here = path === href;
          return (
            <li key={href}>
              <Link
                href={href}
                scroll={false}
                aria-current={here ? "page" : undefined}
                className={[
                  "business-tab flex h-full flex-col items-center justify-center gap-1 rounded-t-xl px-1 py-2 text-center text-xs leading-tight font-bold sm:h-12 sm:flex-row sm:gap-2 sm:px-4 sm:text-sm sm:whitespace-nowrap",
                  here ? "is-active bg-gula-900 text-coconut dark:bg-santan-200 dark:text-gula-900" : "text-santan-700 hover:bg-santan-100 dark:text-santan-200 dark:hover:bg-santan-800",
                ].join(" ")}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                <span>
                  {tc(label)}
                  {count ? <span className="ml-1 font-semibold tabular-nums opacity-75">({count})</span> : null}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
