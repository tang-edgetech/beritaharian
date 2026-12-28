import Link from "@/components/site/link";

export interface DayRowItem {
  key: string;
  /** the word above the number: "Thu", "Today" */
  top: string;
  day: number;
  count: number;
  active: boolean;
  /** the whole day in words with its count, for screen readers and as a tooltip */
  title: string;
  /** a link, or a button when onSelect is given */
  href?: string;
  onSelect?: () => void;
}

/** Seven days side by side with a dot under the ones that have something. Used by Alerts and Events. */
export function DayRow({ label, items, disabled, dot = "bg-alert-600 dark:bg-red-500" }: { label: string; items: DayRowItem[]; disabled?: boolean; /** colour of the dots */ dot?: string }) {
  return (
    <div className="day-row grid grid-cols-7 gap-1 sm:gap-2" role="group" aria-label={label}>
      {items.map((item) => {
        const look = `day-row-day flex min-w-0 flex-col items-center gap-0.5 rounded-2xl py-2 text-xs sm:text-sm ${item.active ? "bg-marigold-400 font-bold text-gula-900" : "hover:bg-santan-100 dark:hover:bg-santan-800"}`;
        const content = (
          <>
            <span className="max-w-full truncate">{item.top}</span>
            <span className="headline text-xl">{item.day}</span>
            <span className={`size-1.5 rounded-full ${item.count ? (item.active ? "bg-gula-900" : dot) : "bg-transparent"}`} aria-hidden />
          </>
        );
        return item.href ? (
          <Link key={item.key} href={item.href} aria-current={item.active ? "date" : undefined} aria-label={item.title} title={item.title} className={look}>
            {content}
          </Link>
        ) : (
          <button key={item.key} type="button" disabled={disabled} onClick={item.onSelect} aria-pressed={item.active} aria-label={item.title} title={item.title} className={look}>
            {content}
          </button>
        );
      })}
    </div>
  );
}
