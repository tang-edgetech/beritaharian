import Link from "@/components/site/link";
import type { ReactNode } from "react";

export interface IconRowItem {
  key: string;
  href: string;
  label: string;
  /** e.g. <Siren aria-hidden /> or <SectorIcon … />; its size is set here. */
  icon: ReactNode;
  active?: boolean;
}

/** Round icons with a word below: the sections of News, the needs in Businesses. Swipes on a phone, wraps on wider screens. */
export function IconRow({ items, label, className = "" }: { items: IconRowItem[]; label: string; className?: string }) {
  if (!items.length) return null;
  return (
    <nav className={`icon-row min-w-0 ${className}`} aria-label={label}>
      <ul className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:gap-4 sm:px-1">
        {items.map((item) => (
          <li key={item.key} className="shrink-0">
            <Link href={item.href} aria-current={item.active ? "page" : undefined} className="icon-row-item group flex w-20 flex-col items-center gap-1.5 rounded-xl text-center">
              <span
                className={`inline-flex size-14 items-center justify-center rounded-full transition-colors [&>svg]:size-6 ${item.active ? "bg-marigold-400 text-gula-900" : "bg-gula-100 text-gula-800 group-hover:bg-gula-200 dark:bg-gula-800 dark:text-coconut dark:group-hover:bg-gula-700"}`}
              >
                {item.icon}
              </span>
              <span className={`w-full text-sm leading-tight break-words ${item.active ? "font-extrabold" : "font-medium"}`}>{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
