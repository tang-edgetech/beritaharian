import { PillLink } from "@/components/design/buttons";
import Link from "@/components/site/link";
import { getServerT, getServerTitleCase } from "@/i18n/server";
import { alertHref } from "@/lib/alert-links";
import { getAlerts } from "@/lib/alerts";
import { ArrowRight, CircleCheck, Megaphone, Siren } from "lucide-react";
import { IncidentIcon } from "./alert-bits";
import { NearAlertsButton } from "./near-alerts-button";

/** Alerts on Home: up to three active ones, most serious first, and the way to report something. Plain on purpose. */
export async function LiveAlertsStrip() {
  const [page, t, tc] = await Promise.all([getAlerts({ state: "active" }, 3, "severity"), getServerT(), getServerTitleCase()]);
  const alerts = page?.data ?? [];
  const total = page?.meta.total ?? alerts.length;

  return (
    <section className="live-alerts-strip site-container" aria-labelledby="live-alerts-title">
      <div className={`flex flex-col gap-4 rounded-card border-2 bg-white p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between dark:bg-santan-900 ${alerts.length ? "border-alert-600 dark:border-red-500" : "border-santan-200 dark:border-santan-800"}`}>
        <div className="flex min-w-0 flex-col gap-2">
          <h2 id="live-alerts-title" className="headline flex items-center gap-2 text-2xl text-gula-900 dark:text-coconut">
            <Siren className={`size-6 shrink-0 ${alerts.length ? "text-alert-600 dark:text-red-400" : "text-santan-500"}`} aria-hidden />
            {tc(t("Live alerts"))}
          </h2>
          {alerts.length ? (
            <ul className="live-alerts-list flex min-w-0 flex-col gap-x-6 sm:flex-row sm:flex-wrap">
              {alerts.map((a) => (
                <li key={a.ref} className="min-w-0">
                  <Link href={alertHref(a.ref)} className="live-alert-link flex min-h-11 min-w-0 items-center gap-2 font-semibold text-gula-900 hover:underline dark:text-coconut">
                    <IncidentIcon icon={a.type?.icon} className="size-5 shrink-0 text-alert-600 dark:text-red-400" />
                    <span className="min-w-0 break-words">
                      {a.title}
                      {a.area ? <span className="font-normal text-santan-600 dark:text-santan-300"> · {a.area.name}</span> : null}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : page ? (
            <p className="live-alerts-quiet flex items-center gap-2 text-santan-700 dark:text-santan-200">
              <CircleCheck className="size-5 shrink-0 text-pandan-700 dark:text-pandan-300" aria-hidden />
              {t("No active alerts right now.")}
            </p>
          ) : (
            // never say "all quiet" when we simply couldn't ask
            <p className="live-alerts-unknown text-santan-700 dark:text-santan-200">{t("We couldn't check for alerts just now. Please open the alerts page.")}</p>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {alerts.length ? <NearAlertsButton /> : null}
          <PillLink href="/alerts" tone="outline">
            {total > alerts.length ? tc(t("All {count}", { count: total })) : tc(t("All alerts"))}
            <ArrowRight className="size-4" aria-hidden />
          </PillLink>
          <PillLink href="/report">
            <Megaphone className="size-4" aria-hidden />
            {tc(t("Report a problem"))}
          </PillLink>
        </div>
      </div>
    </section>
  );
}
