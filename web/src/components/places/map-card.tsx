"use client";

import Link from "@/components/site/link";
import { useT } from "@/i18n/client";
import { ArrowRight, X } from "lucide-react";
import type { ReactNode } from "react";

/** The small card of a chosen pin. The whole card is one link: a tap goes straight to the business, event or alert. */
export function MapCard({ title, href, action, badges, onClose, children }: { title: string; href: string; /** the words on the button */ action: string; badges?: ReactNode; onClose: () => void; children?: ReactNode }) {
  const t = useT();
  return (
    <div className="map-card absolute inset-x-3 bottom-12 z-[600] sm:right-auto sm:bottom-12 sm:left-3 sm:w-96" role="dialog" aria-label={title}>
      <div className="group relative flex flex-col gap-2 rounded-card bg-white p-4 shadow-xl dark:bg-santan-900">
        <button type="button" onClick={onClose} className="absolute top-2 right-2 z-10 inline-flex size-9 items-center justify-center rounded-full hover:bg-santan-100 dark:hover:bg-santan-800" aria-label={t("Close")} title={t("Close")}>
          <X className="size-4" aria-hidden />
        </button>
        {badges ? <div className="flex flex-wrap items-center gap-1.5 pr-8">{badges}</div> : null}
        <p className="headline pr-8 text-xl text-gula-900 dark:text-coconut">{title}</p>
        {children}
        <Link href={href} className="mt-1 inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-gula-900 px-4 text-sm font-bold text-coconut group-hover:bg-gula-800 after:absolute after:inset-0 after:rounded-card dark:bg-marigold-400 dark:text-gula-900 dark:group-hover:bg-marigold-300">
          {action}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
