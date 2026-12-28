import { formatDateTime } from "@/lib/format";
import type { AlertReactionStatus, AlertReactions } from "@cendol/api-client";
import { CircleCheckBig, ThumbsUp, TrendingUp, TriangleAlert } from "lucide-react";
import Link from "next/link";

const STATUS: Record<AlertReactionStatus, { label: string; icon: typeof ThumbsUp; tone: string }> = {
  still_there: { label: "Still There", icon: TriangleAlert, tone: "bg-marigold-50 dark:bg-marigold-900/40" },
  getting_worse: { label: "Getting Worse", icon: TrendingUp, tone: "bg-satay-50 dark:bg-satay-900/40" },
  cleared: { label: "No Longer There", icon: CircleCheckBig, tone: "bg-pandan-50 dark:bg-pandan-900/40" },
};

/** What signed-in readers say they see at the alert now, and how many agree with it. */
export function AlertReactionSummary({ reactions }: { reactions: AlertReactions }) {
  const cleared = reactions.statuses.find((s) => s.key === "cleared")?.count ?? 0;
  const present = reactions.statuses.filter((s) => s.key !== "cleared").reduce((sum, s) => sum + s.count, 0);

  return (
    <section className="alert-reaction-summary panel-card flex flex-col gap-3" aria-labelledby="alert-reactions-title">
      <div>
        <h2 id="alert-reactions-title" className="panel-card-title">
          What Readers See
        </h2>
        <p className="panel-card-description">
          {reactions.enabled
            ? `Signed-in readers' answers from the last ${reactions.fresh_hours} hours. One answer per person.`
            : "Reactions are turned off. Readers can't answer until you turn them on."}{" "}
          <Link href="/settings/reports" className="underline underline-offset-2">
            Change in Settings
          </Link>
        </p>
      </div>
      <ul className="grid gap-2 sm:grid-cols-4">
        {reactions.statuses.map((s) => {
          const meta = STATUS[s.key];
          return (
            <li key={s.key} className={`alert-reaction-count flex flex-col gap-0.5 rounded-lg p-3 ${meta.tone}`}>
              <span className="flex items-center gap-1.5 text-xs font-medium">
                <meta.icon className="size-3.5" aria-hidden />
                {meta.label}
              </span>
              <span className="text-2xl font-semibold tabular-nums">{s.count}</span>
              <span className="text-xs text-muted-foreground">{s.last_at ? `${s.nearby} from nearby. Latest ${formatDateTime(s.last_at)}` : "No answers yet"}</span>
            </li>
          );
        })}
        <li className="alert-reaction-count flex flex-col gap-0.5 rounded-lg bg-muted p-3">
          <span className="flex items-center gap-1.5 text-xs font-medium">
            <ThumbsUp className="size-3.5" aria-hidden />
            Agree
          </span>
          <span className="text-2xl font-semibold tabular-nums">{reactions.agree}</span>
          <span className="text-xs text-muted-foreground">All time</span>
        </li>
      </ul>
      {reactions.open && cleared >= 3 && cleared > present ? (
        <p className="alert-reaction-hint rounded-lg bg-pandan-50 p-3 text-sm dark:bg-pandan-900/40">
          Most readers say it&apos;s no longer there. Check, and close the report if it&apos;s over so the alert shows as resolved.
        </p>
      ) : null}
    </section>
  );
}
