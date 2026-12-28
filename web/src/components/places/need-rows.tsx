import { ScrollEffect } from "@/components/motion/scroll-effect";
import Link from "@/components/site/link";
import { ArrowRight } from "lucide-react";

export interface NeedRow {
  key: string;
  href: string;
  label: string;
  hint: string;
}

/** The needs as big words, one to a line, filling with yellow when pointed at. For Home, where there is room. */
export function NeedRows({ items, label }: { items: NeedRow[]; label: string }) {
  return (
    <ScrollEffect effect="rise">
      <nav aria-label={label}>
        <ul className="need-rows border-b-2 border-pandan-600">
          {items.map((item) => (
            <li key={item.key} className="border-t-2 border-pandan-600">
              <Link
                href={item.href}
                className="need-row group relative isolate flex min-h-14 items-center justify-between gap-4 overflow-hidden py-2 transition-colors duration-300 before:absolute before:inset-0 before:-z-10 before:origin-bottom before:scale-y-0 before:bg-marigold-400 before:transition-transform before:duration-300 hover:text-gula-900 hover:before:scale-y-100 focus-visible:text-gula-900 focus-visible:before:scale-y-100 motion-reduce:transition-none motion-reduce:before:transition-none"
              >
                <span className="headline text-4xl transition-transform duration-300 group-hover:translate-x-4 motion-reduce:transition-none sm:text-6xl lg:text-7xl">{item.label}</span>
                <span className="flex items-center gap-3 pr-1 text-right sm:pr-4">
                  <span className="hidden sm:inline">{item.hint}</span>
                  <ArrowRight className="size-6 shrink-0" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </ScrollEffect>
  );
}
