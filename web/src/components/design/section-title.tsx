import Link from "@/components/site/link";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

interface SectionTitleProps {
  id: string;
  children: ReactNode;
  /** A short line under the title. */
  lead?: ReactNode;
  /** Where "see all" goes, with its words. */
  href?: string;
  more?: string;
}

/** The heading of a part of a page, with an optional way to the full list on the right. */
export function SectionTitle({ id, children, lead, href, more }: SectionTitleProps) {
  return (
    <div className="section-title flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 id={id} className="headline text-3xl text-gula-900 sm:text-4xl dark:text-coconut">
          {children}
        </h2>
        {lead ? <p className="page-lead text-sm sm:text-base">{lead}</p> : null}
      </div>
      {href && more ? (
        <Link href={href} className="section-title-more inline-flex min-h-11 items-center gap-1 text-sm font-bold text-pandan-700 hover:underline dark:text-pandan-300">
          {more}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}
