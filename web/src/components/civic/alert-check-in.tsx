"use client";

import { errorMessage } from "@/components/account/auth-ui";
import Link from "@/components/site/link";
import { useLang, useT, useTitleCase } from "@/i18n/client";
import { usePathname, useRouter } from "@/i18n/navigation";
import { alertHref } from "@/lib/alert-links";
import { rememberReturn, useReader } from "@/lib/auth";
import { currentPosition, locationPermission } from "@/lib/location";
import { distanceText } from "@/lib/place-links";
import type { AlertCard, AlertReactionStatus } from "@cendol/api-client";
import { Loader2, MapPin, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { ANSWERS, answerAlert, CHECK_IN_EVENT } from "./alert-answers";
import { IncidentIcon } from "./alert-bits";

const API = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1").replace(/\/$/, "");
const ASKED_KEY = "cs-alerts-asked";
/** The same alert is asked about again after this long; the area is looked at once per this long. */
const ASK_AGAIN_MS = 6 * 3_600_000;
const LOOK_AGAIN_MS = 10 * 60_000;
/** Let the page, and a landing popup, come first. */
const WAIT_MS = 5000;
/** Never over a form or someone's account. */
const QUIET = /^\/(login|register|report|account|my-business|forgot-password|reset-password)(\/|$)/;

function asked(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(ASKED_KEY) ?? "{}") as Record<string, number>;
  } catch {
    return {};
  }
}

function remember(key: string) {
  try {
    const now = Date.now();
    const kept = Object.entries(asked()).filter(([, at]) => now - at < ASK_AGAIN_MS);
    localStorage.setItem(ASKED_KEY, JSON.stringify({ ...Object.fromEntries(kept), [key]: now }));
  } catch {
    /* storage blocked: the reader may be asked again on the next visit */
  }
}

type Card = { alerts: AlertCard[] } | { note: string };

/**
 * "Is this still happening?": a small card for readers close to an active alert. It comes up by itself only when the
 * browser already lets this site read the location (they used "Near Me" before), so nobody gets a surprise question;
 * "I'm Nearby" next to the alerts asks everyone else.
 */
export function AlertCheckIn() {
  const t = useT();
  const tc = useTitleCase();
  const lang = useLang();
  const reader = useReader();
  const router = useRouter();
  const pathname = usePathname();
  const [card, setCard] = useState<Card | null>(null);
  const [busy, setBusy] = useState<AlertReactionStatus | "looking" | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const quiet = QUIET.test(pathname);

  const look = useCallback(
    async (byHand: boolean) => {
      if (byHand) {
        setResult(null);
        setCard(null);
        setBusy("looking");
      }
      try {
        const at = await currentPosition();
        if (!at) {
          if (byHand) setCard({ note: t("We couldn't get your location. Check that location is allowed for this site, then try again.") });
          return;
        }
        remember("looked");
        const response = await fetch(`${API}/public/alerts/nearby?lat=${at.latitude}&lng=${at.longitude}`, { headers: { Accept: "application/json", "X-Locale": lang } });
        if (!response.ok) throw new Error(String(response.status));
        const near = ((await response.json()) as { data: AlertCard[] }).data;
        const before = asked();
        const alerts = byHand ? near : near.filter((a) => Date.now() - (before[a.ref] ?? 0) > ASK_AGAIN_MS);
        if (alerts.length) {
          setResult(null);
          setCard({ alerts });
        } else if (byHand) {
          setCard({ note: t("There are no active alerts close to you right now.") });
        }
      } catch {
        if (byHand) setCard({ note: t("We couldn't check for alerts near you. Please try again in a minute.") });
      } finally {
        if (byHand) setBusy(null);
      }
    },
    [lang, t],
  );

  useEffect(() => {
    if (quiet) return;
    const byHand = () => void look(true);
    window.addEventListener(CHECK_IN_EVENT, byHand);
    const timer = setTimeout(async () => {
      if (Date.now() - (asked().looked ?? 0) < LOOK_AGAIN_MS) return;
      if ((await locationPermission()) === "granted") await look(false);
    }, WAIT_MS);
    return () => {
      window.removeEventListener(CHECK_IN_EVENT, byHand);
      clearTimeout(timer);
    };
  }, [look, quiet]);

  if (quiet || (!card && busy !== "looking")) return null;
  const alert = card && "alerts" in card ? card.alerts[0] : null;
  // its own page already asks "Are you there now?"
  if (alert && pathname === alertHref(alert.ref)) return null;

  function next() {
    setResult(null);
    if (alert) remember(alert.ref);
    const rest = card && "alerts" in card ? card.alerts.slice(1) : [];
    setCard(rest.length ? { alerts: rest } : null);
  }

  async function answer(status: AlertReactionStatus) {
    if (!alert) return;
    if (!reader) {
      rememberReturn(`${alertHref(alert.ref)}#alert-reactions`);
      router.push("/login");
      return;
    }
    setBusy(status);
    try {
      const r = await answerAlert(alert.ref, status);
      remember(alert.ref);
      setResult({ ok: true, text: r.message });
    } catch (error) {
      setResult({ ok: false, text: errorMessage(error) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <section
      aria-label={t("Alerts near you")}
      aria-live="polite"
      className="alert-check-in fixed inset-x-3 bottom-20 z-30 flex flex-col gap-3 rounded-card border-2 border-alert-600 bg-white p-4 shadow-2xl sm:right-4 sm:left-auto sm:w-96 md:bottom-4 dark:border-red-500 dark:bg-santan-900"
    >
      {busy === "looking" ? (
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          {t("Looking for alerts near you…")}
        </p>
      ) : (
        <button type="button" onClick={next} aria-label={t("Close")} title={t("Close")} className="absolute top-2 right-2 inline-flex size-9 items-center justify-center rounded-full hover:bg-santan-100 dark:hover:bg-santan-800">
          <X className="size-4" aria-hidden />
        </button>
      )}

      {card && "note" in card ? <p className="pr-8 text-sm font-semibold">{card.note}</p> : null}

      {alert ? (
        <>
          <div className="flex flex-col gap-1 pr-8">
            <p className="flex items-center gap-2 text-sm font-bold text-alert-600 dark:text-red-400">
              <IncidentIcon icon={alert.type?.icon} className="size-5 shrink-0" />
              {t("Is this still happening?")}
            </p>
            <Link href={alertHref(alert.ref)} className="headline text-xl text-gula-900 hover:underline dark:text-coconut">
              {alert.title}
            </Link>
            <p className="flex items-center gap-1 text-sm text-santan-600 dark:text-santan-300">
              <MapPin className="size-3.5 shrink-0" aria-hidden />
              {[alert.place ?? alert.area?.name, distanceText(t, alert.distance_m)].filter(Boolean).join(" · ")}
            </p>
          </div>
          {result?.ok ? (
            <p className="text-sm font-semibold text-pandan-700 dark:text-pandan-300">{result.text}</p>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2" role="group" aria-label={t("What you see there now")}>
                {(Object.keys(ANSWERS) as AlertReactionStatus[]).map((status) => {
                  const { icon: Icon, label } = ANSWERS[status];
                  return (
                    <button
                      key={status}
                      type="button"
                      disabled={busy !== null}
                      onClick={() => answer(status)}
                      className="alert-check-in-answer flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border-2 border-santan-300 p-1.5 text-center text-xs leading-tight font-bold hover:bg-santan-100 dark:border-santan-700 dark:hover:bg-santan-800"
                    >
                      {busy === status ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Icon className="size-5" aria-hidden />}
                      {tc(t(label))}
                    </button>
                  );
                })}
              </div>
              {result ? <p className="text-sm font-semibold text-satay-700 dark:text-satay-300">{result.text}</p> : null}
              <p className="text-xs text-santan-600 dark:text-santan-300">
                {reader ? t("We check your location to see that you're nearby. It isn't saved.") : t("Sign in to answer. Each reader counts once.")}
              </p>
            </>
          )}
        </>
      ) : null}
    </section>
  );
}
