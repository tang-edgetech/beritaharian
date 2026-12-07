"use client";

import { errorMessage } from "@/components/account/auth-ui";
import { readerApi, rememberReturn, useReader } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { useLang, useT, useTitleCase } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import { usePathname, useRouter } from "@/i18n/navigation";
import type { AlertReactionStatus, AlertReactions as Reactions } from "@cendol/api-client";
import { CircleCheckBig, Loader2, ThumbsUp, TrendingUp, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";

const STATUS: Record<AlertReactionStatus, { label: string; icon: typeof ThumbsUp; on: string }> = {
  still_there: { label: msg("Still There"), icon: TriangleAlert, on: "is-on border-marigold-500 bg-marigold-50 text-gula-900 dark:bg-gula-900 dark:text-marigold-100" },
  getting_worse: { label: msg("Getting Worse"), icon: TrendingUp, on: "is-on border-satay-500 bg-satay-50 text-satay-900 dark:bg-satay-950 dark:text-satay-100" },
  cleared: { label: msg("No Longer There"), icon: CircleCheckBig, on: "is-on border-pandan-600 bg-pandan-50 text-pandan-900 dark:bg-pandan-950 dark:text-pandan-100" },
};

/**
 * "What do you see there now?" buttons and an Agree button under a public alert.
 * Counts load for everyone; signed-out readers are sent to sign in when they tap.
 */
export function AlertReactions({ alertRef }: { alertRef: string }) {
  const t = useT();
  const tc = useTitleCase();
  const lang = useLang();
  const reader = useReader();
  const router = useRouter();
  const pathname = usePathname();
  const [data, setData] = useState<Reactions | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const ref = encodeURIComponent(alertRef);

  useEffect(() => {
    let live = true;
    readerApi
      .get<{ data: Reactions }>(reader ? `me/alerts/${ref}/reactions` : `public/alerts/${ref}/reactions`)
      .then((r) => live && setData(r.data))
      .catch(() => live && setData(null));
    return () => {
      live = false;
    };
  }, [reader, ref]);

  if (!data || !data.enabled) return null;

  function needSignIn() {
    rememberReturn(`${pathname}#alert-reactions`);
    router.push("/login");
  }

  async function act(key: string, call: () => Promise<{ message: string; data: Reactions }>) {
    if (!reader) return needSignIn();
    setBusy(key);
    setMessage(null);
    try {
      const r = await call();
      setData(r.data);
      setMessage({ tone: "ok", text: r.message });
    } catch (error) {
      setMessage({ tone: "error", text: errorMessage(error) });
    } finally {
      setBusy(null);
    }
  }

  const mine = data.mine;
  const setStatus = (key: AlertReactionStatus) =>
    act(key, () => readerApi.put(`me/alerts/${ref}/reactions/status`, { status: mine?.status === key ? null : key }));
  const agree = () => act("agree", () => readerApi.post(`me/alerts/${ref}/reactions/agree`));

  return (
    <section id="alert-reactions" className="alert-reactions flex scroll-mt-24 flex-col gap-3 rounded-card border border-santan-200 bg-white p-4 dark:border-santan-800 dark:bg-santan-900" aria-labelledby="alert-reactions-title">
      {data.open ? (
        <>
          <div>
            <h2 id="alert-reactions-title" className="font-display text-lg font-black text-gula-900 dark:text-coconut">
              {tc(t("Are you there now?"))}
            </h2>
            <p className="text-sm text-santan-600 dark:text-santan-300">
              {t("Tell other readers what you see. Answers from the last {hours} hours are counted.", { hours: data.fresh_hours })}
            </p>
          </div>
          <div className="alert-reaction-buttons grid gap-2 sm:grid-cols-3" role="group" aria-label={t("What you see there now")}>
            {data.statuses.map((s) => {
              const meta = STATUS[s.key];
              const on = mine?.status === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setStatus(s.key)}
                  disabled={busy !== null}
                  aria-pressed={on}
                  title={on ? t("Tap again to remove your answer") : t("Tell others: {answer}", { answer: t(meta.label) })}
                  className={`alert-reaction-button flex items-center justify-between gap-2 rounded-xl border-2 px-3 py-2.5 text-left text-sm font-bold transition-colors ${on ? meta.on : "border-santan-200 hover:bg-santan-100 dark:border-santan-700 dark:hover:bg-santan-800"}`}
                >
                  <span className="flex items-center gap-2">
                    {busy === s.key ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <meta.icon className="size-4" aria-hidden />}
                    {tc(t(meta.label))}
                  </span>
                  <span className="alert-reaction-count tabular-nums">{s.count}</span>
                </button>
              );
            })}
          </div>
          <LatestLine statuses={data.statuses} lang={lang} />
        </>
      ) : (
        <h2 id="alert-reactions-title" className="text-sm font-bold text-gula-900 dark:text-coconut">
          {tc(t("Did this alert help?"))}
        </h2>
      )}

      <div className="alert-agree flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={agree}
          disabled={busy !== null}
          aria-pressed={Boolean(mine?.agreed)}
          title={mine?.agreed ? t("Remove your agree mark") : t("Agree that this alert is accurate")}
          className={`alert-agree-button inline-flex h-10 items-center gap-1.5 rounded-full border-2 px-4 text-sm font-bold ${mine?.agreed ? "border-pandan-600 bg-pandan-50 text-pandan-800 dark:bg-pandan-950 dark:text-pandan-100" : "border-santan-300 hover:bg-santan-100 dark:border-santan-700 dark:hover:bg-santan-800"}`}
        >
          {busy === "agree" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ThumbsUp className="size-4" aria-hidden />}
          {mine?.agreed ? tc(t("You Agree")) : tc(t("Agree"))}
          <span className="tabular-nums">· {data.agree}</span>
        </button>
        {!reader ? <span className="text-xs text-santan-500">{t("Sign in to answer. Each reader counts once.")}</span> : null}
      </div>

      {message ? (
        <p role="status" className={`alert-reaction-message text-sm font-semibold ${message.tone === "ok" ? "text-pandan-700 dark:text-pandan-300" : "text-satay-700 dark:text-satay-300"}`}>
          {message.text}
        </p>
      ) : null}
    </section>
  );
}

function LatestLine({ statuses, lang }: { statuses: Reactions["statuses"]; lang: ReturnType<typeof useLang> }) {
  const t = useT();
  const latest = statuses.filter((s) => s.last_at).sort((a, b) => (b.last_at ?? "").localeCompare(a.last_at ?? ""))[0];
  if (!latest?.last_at) return <p className="text-xs text-santan-500">{t("No one has answered yet. Be the first.")}</p>;
  return (
    <p className="text-xs text-santan-500">
      {t("Latest answer: {answer}, {time}", { answer: t(STATUS[latest.key].label), time: formatDateTime(latest.last_at, lang) })}
    </p>
  );
}
