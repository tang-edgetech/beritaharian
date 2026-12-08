"use client";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { SiteStats } from "@cendol/api-client";
import { useQuery } from "@tanstack/react-query";
import { Eye, MessageCircle, Navigation, PhoneCall } from "lucide-react";
import { useState, type ReactNode } from "react";

const RANGES = [7, 30, 90] as const;

/** A business website's visits, button taps and most-viewed sections over 7, 30 or 90 days. */
export function WebsiteStatsView({ siteId }: { siteId: string }) {
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const query = useQuery({
    queryKey: ["directory-website-stats", siteId, days],
    queryFn: () => api.get<{ data: SiteStats }>(`admin/directory/sites/${siteId}/stats?days=${days}`).then((r) => r.data),
  });

  return (
    <div className="website-stats-view flex flex-col gap-4">
      <div className="website-stats-range flex flex-wrap gap-2" role="group" aria-label="Period">
        {RANGES.map((range) => (
          <Button key={range} size="sm" variant={days === range ? "default" : "outline"} aria-pressed={days === range} onClick={() => setDays(range)}>
            Last {range} Days
          </Button>
        ))}
      </div>

      {query.isPending ? (
        <Skeleton className="h-96 w-full" />
      ) : query.isError ? (
        <p className="text-sm text-destructive">{query.error.message}</p>
      ) : (
        <>
          <ul className="website-stats-totals grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Total icon={<Eye className="size-4" aria-hidden />} label="Visits" value={query.data.totals.visits} />
            <Total icon={<MessageCircle className="size-4" aria-hidden />} label="WhatsApp Taps" value={query.data.totals.whatsapp} />
            <Total icon={<PhoneCall className="size-4" aria-hidden />} label="Call Taps" value={query.data.totals.calls} />
            <Total icon={<Navigation className="size-4" aria-hidden />} label="Directions Taps" value={query.data.totals.directions} />
          </ul>

          <section className="panel-card flex flex-col gap-3" aria-labelledby="website-stats-daily">
            <div>
              <h2 id="website-stats-daily" className="panel-card-title">
                Visits per Day
              </h2>
              <p className="panel-card-description">{query.data.all_time_visits.toLocaleString()} visits since the website first went live.</p>
            </div>
            <DailyBars daily={query.data.daily} />
          </section>

          <section className="panel-card flex flex-col gap-3" aria-labelledby="website-stats-sections">
            <div>
              <h2 id="website-stats-sections" className="panel-card-title">
                Most Viewed Sections
              </h2>
              <p className="panel-card-description">
                How many visits scrolled down to each part of the page. The welcome banner is seen on every visit, so it isn&apos;t listed.
              </p>
            </div>
            {query.data.sections.length ? (
              <ol className="flex flex-col gap-2">
                {query.data.sections.map((s) => (
                  <li key={s.key} className="flex flex-col gap-1">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-medium">{s.label}</span>
                      <span className="text-muted-foreground tabular-nums">
                        {s.views.toLocaleString()} views · {s.percent}% of visits
                      </span>
                    </div>
                    <svg viewBox="0 0 100 2" preserveAspectRatio="none" className="h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
                      <rect width={s.percent} height="2" className="fill-pandan-600 dark:fill-pandan-400" />
                    </svg>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">No section views in this period.</p>
            )}
          </section>

          <section className="panel-card flex flex-col gap-3" aria-labelledby="website-stats-table">
            <h2 id="website-stats-table" className="panel-card-title">
              Day by Day
            </h2>
            <div className="max-h-96 overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-card text-left text-muted-foreground">
                  <tr>
                    <th scope="col" className="py-1.5 pr-3 font-medium">
                      Day
                    </th>
                    <th scope="col" className="py-1.5 pr-3 text-right font-medium">
                      Visits
                    </th>
                    <th scope="col" className="py-1.5 pr-3 text-right font-medium">
                      WhatsApp
                    </th>
                    <th scope="col" className="py-1.5 pr-3 text-right font-medium">
                      Call
                    </th>
                    <th scope="col" className="py-1.5 text-right font-medium">
                      Directions
                    </th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {[...query.data.daily].reverse().map((d) => (
                    <tr key={d.day} className="border-t">
                      <th scope="row" className="py-1.5 pr-3 text-left font-normal">
                        {formatDate(d.day)}
                      </th>
                      <td className="py-1.5 pr-3 text-right">{d.visits}</td>
                      <td className="py-1.5 pr-3 text-right">{d.whatsapp}</td>
                      <td className="py-1.5 pr-3 text-right">{d.calls}</td>
                      <td className="py-1.5 text-right">{d.directions}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function Total({ icon, label, value }: { icon: ReactNode; label: string; value: number }) {
  return (
    <li className="panel-card flex flex-col gap-1">
      <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
        {icon}
        {label}
      </span>
      <span className="text-2xl font-semibold tabular-nums">{value.toLocaleString()}</span>
    </li>
  );
}

/** Visits as bars; the Day by Day table has the same numbers for screen readers. */
function DailyBars({ daily }: { daily: SiteStats["daily"] }) {
  const max = Math.max(1, ...daily.map((d) => d.visits));
  const width = 10;
  const height = 100;
  return (
    <figure className="flex flex-col gap-1">
      <div className="flex gap-2">
        <div className="flex flex-col justify-between text-right text-xs text-muted-foreground tabular-nums" aria-hidden>
          <span>{max}</span>
          <span>0</span>
        </div>
        <svg viewBox={`0 0 ${daily.length * width} ${height}`} preserveAspectRatio="none" className="h-40 w-full min-w-0 flex-1 rounded-md bg-muted" aria-hidden>
          {daily.map((d, i) => {
            const h = (d.visits / max) * (height - 4);
            return (
              <rect key={d.day} x={i * width + 1.5} y={height - h} width={width - 3} height={h} className="fill-pandan-600 dark:fill-pandan-400">
                <title>{`${formatDate(d.day)}: ${d.visits}`}</title>
              </rect>
            );
          })}
        </svg>
      </div>
      <figcaption className="flex justify-between pl-6 text-xs text-muted-foreground">
        <span>{formatDate(daily[0]?.day)}</span>
        <span>{formatDate(daily[daily.length - 1]?.day)}</span>
      </figcaption>
    </figure>
  );
}
