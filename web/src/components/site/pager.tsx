import Link from "@/components/site/link";
import { getServerT } from "@/i18n/server";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** 1 … 4 5 6 … 12 — the first, the last and two either side of the current page. */
export function pageNumbers(page: number, last: number): (number | null)[] {
  const out: (number | null)[] = [];
  for (let n = 1; n <= last; n++) {
    if (n === 1 || n === last || Math.abs(n - page) <= 2) out.push(n);
    else if (out[out.length - 1] !== null) out.push(null);
  }
  return out;
}

/** Numbered pages under a list, with previous and next. Every page is a real address, so it works without JavaScript. */
export async function Pager({ page, last, link, label }: { page: number; last: number; link: (n: number) => string; label: string }) {
  if (last <= 1) return null;
  const t = await getServerT();
  const arrow = "pager-link inline-flex size-10 items-center justify-center rounded-full border border-santan-300 hover:bg-santan-100 dark:border-santan-700 dark:hover:bg-santan-800";
  return (
    <nav className="site-pager flex flex-wrap items-center justify-center gap-1.5 border-t border-santan-200 pt-5 dark:border-santan-800" aria-label={label}>
      {page > 1 ? (
        <Link href={link(page - 1)} className={arrow} aria-label={t("Previous page")} title={t("Previous page")}>
          <ChevronLeft className="size-4" aria-hidden />
        </Link>
      ) : null}
      {pageNumbers(page, last).map((n, i) =>
        n === null ? (
          <span key={`gap-${i}`} className="px-1 text-santan-500" aria-hidden>
            …
          </span>
        ) : (
          <Link
            key={n}
            href={link(n)}
            aria-current={n === page ? "page" : undefined}
            className={`pager-number inline-flex size-10 items-center justify-center rounded-full text-sm font-bold tabular-nums ${n === page ? "bg-gula-900 text-white dark:bg-coconut dark:text-gula-900" : "hover:bg-santan-100 dark:hover:bg-santan-800"}`}
          >
            {n}
          </Link>
        ),
      )}
      {page < last ? (
        <Link href={link(page + 1)} className={arrow} aria-label={t("Next page")} title={t("Next page")}>
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      ) : null}
    </nav>
  );
}
