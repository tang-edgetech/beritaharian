"use client";

import { errorMessage, Field, fieldErrors, FormMessage } from "@/components/account/auth-ui";
import { SelectField, TextAreaField } from "@/components/places/form-bits";
import { SponsoredLabel } from "@/components/places/place-bits";
import { ConfirmDialog } from "@/components/site/confirm-dialog";
import { ShoutoutStrip, SponsoredCard } from "@/components/sponsored/sponsored-cards";
import { readerApi } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import type { AdSlot, AreaGroup, BookingInput, BusinessFull, OwnerPromotionsPage, Placement, PlacementQuote, Sector, SponsoredItem } from "@cendol/api-client";
import { Loader2, MousePointerClick } from "lucide-react";
import Link from "@/components/site/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useLang, useT, useTitleCase } from "@/i18n/client";
import { plural } from "@/i18n/translate";
import { buttonClass, PanelSection, PanelSkeleton, placementTone, StatusPill, todayInMelaka, useOwnerData, withNodes } from "./sales-bits";

const HEADLINE_MAX = 120;

/** Promote tab: what the paid spots are, a booking form with a live price, and this place's bookings. */
export function PromotePanel({ place }: { place: BusinessFull }) {
  const t = useT();
  const tc = useTitleCase();
  const lang = useLang();
  const { data, error, loading, reload } = useOwnerData<OwnerPromotionsPage>(`me/businesses/${place.id}/promotions`);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [cancelling, setCancelling] = useState<Placement | null>(null);
  const [busy, setBusy] = useState(false);

  async function cancelBooking() {
    if (!cancelling) return;
    setBusy(true);
    try {
      const r = await readerApi.post<{ message: string }>(`me/businesses/${place.id}/promotions/${cancelling.id}/cancel`);
      setMessage({ tone: "success", text: r.message });
      reload();
    } catch (e) {
      setMessage({ tone: "error", text: errorMessage(e) });
    } finally {
      setBusy(false);
      setCancelling(null);
    }
  }

  if (loading) return <PanelSkeleton />;
  if (error || !data) return <FormMessage>{error ?? t("We couldn't load your promotions.")}</FormMessage>;

  return (
    <div className="promote-panel flex flex-col gap-8">
      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}

      <PanelSection
        name="promote-slots"
        scope={place.id}
        title={tc(t("Paid spots"))}
        lead={withNodes(t("Promotions show in their own box marked {label}. They never change your place in the list, on the map or in reviews."), {
          label: <SponsoredLabel className="mx-0.5 align-middle" />,
        })}
      >
        {data.slots.length ? (
          <ul className="promote-slot-list grid gap-3 sm:grid-cols-2">
            {data.slots.map((slot) => (
              <li key={slot.slug} className="promote-slot flex flex-col gap-1.5 rounded-card border border-santan-200 bg-white p-4 dark:border-santan-800 dark:bg-santan-900">
                <span className="font-bold text-gula-900 dark:text-coconut">{slot.name}</span>
                {slot.description ? <span className="text-sm text-santan-600 dark:text-santan-300">{slot.description}</span> : null}
                <span className="text-sm">
                  {withNodes(t("{price} a day"), { price: <strong>{slot.price_per_day}</strong> })} ·{" "}
                  {slot.min_days === slot.max_days ? plural(t, slot.min_days, "{count} day", "{count} days") : t("{min} to {max} days", { min: slot.min_days, max: slot.max_days })}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-card bg-santan-100 p-5 text-sm text-santan-600 dark:bg-santan-900 dark:text-santan-300">{t("No paid spots are open for booking right now.")}</p>
        )}
      </PanelSection>

      {data.slots.length ? (
        <PanelSection
          name="promote-book"
          scope={place.id}
          title={tc(t("Book a promotion"))}
          lead={data.discount_percent ? t("Your plan gives you {percent}% off.", { percent: data.discount_percent }) : t("Pro and Premium plans get a discount on promotions.")}
        >
          {place.status === "active" ? (
            <BookingForm place={place} slots={data.slots} onBooked={(text) => { setMessage({ tone: "success", text }); reload(); }} />
          ) : (
            <p className="rounded-card bg-marigold-50 p-4 text-sm dark:bg-gula-900">{t("Promotions can be booked once your listing is live on the map.")}</p>
          )}
        </PanelSection>
      ) : null}

      <PanelSection name="promote-bookings" scope={place.id} title={tc(t("Your bookings"))}>
        {data.bookings.length ? (
          <ul className="promote-booking-list flex flex-col gap-3">
            {data.bookings.map((b) => (
              <BookingRow key={b.id} booking={b} placeId={place.id} onCancel={() => setCancelling(b)} />
            ))}
          </ul>
        ) : (
          <p className="rounded-card bg-santan-100 p-5 text-sm text-santan-600 dark:bg-santan-900 dark:text-santan-300">{t("No bookings yet.")}</p>
        )}
      </PanelSection>

      <ConfirmDialog open={cancelling !== null} title={t("Cancel this booking?")} confirmLabel={tc(t("Cancel booking"))} cancelLabel={tc(t("Keep it"))} busy={busy} onConfirm={cancelBooking} onCancel={() => setCancelling(null)}>
        {cancelling ? (
          <p>
            {t("{slot}, {start} to {end}.", { slot: cancelling.slot?.name ?? t("Promotion"), start: formatDate(cancelling.starts_on, lang), end: formatDate(cancelling.ends_on, lang) })}
            {cancelling.invoice ? ` ${t("Its invoice {number} is cancelled too, so don't pay it.", { number: cancelling.invoice.number })}` : ""}
          </p>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}

const CANCELLABLE = new Set(["review", "awaiting_payment"]);

function BookingRow({ booking: b, placeId, onCancel }: { booking: Placement; placeId: string; onCancel: () => void }) {
  const t = useT();
  const tc = useTitleCase();
  const lang = useLang();
  const where = b.sector?.name ?? b.area?.name;
  const showClicks = b.stage === "live" || b.stage === "ended";
  return (
    <li className={`promote-booking is-${b.stage} flex flex-col gap-2 rounded-card border border-santan-200 bg-white p-4 text-sm dark:border-santan-800 dark:bg-santan-900`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="flex min-w-0 flex-col">
          <span className="font-bold text-gula-900 dark:text-coconut">
            {b.slot?.name ?? tc(t("Promotion"))}
            {where ? <span className="font-normal text-santan-500"> · {where}</span> : null}
          </span>
          <span className="text-santan-600 dark:text-santan-300">
            {t("{start} to {end}", { start: formatDate(b.starts_on, lang), end: formatDate(b.ends_on, lang) })} ({plural(t, b.days, "{count} day", "{count} days")})
          </span>
        </span>
        <StatusPill tone={placementTone(b.stage)}>{b.status_label}</StatusPill>
      </div>
      {b.headline ? <p className="break-words text-santan-700 italic dark:text-santan-200">&ldquo;{b.headline}&rdquo;</p> : null}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span>
          <strong>{b.price}</strong>
          {b.discount ? <span className="text-santan-500"> {t("(includes {amount} plan discount)", { amount: b.discount })}</span> : null}
        </span>
        {b.invoice ? (
          <Link href={`/my-business/${placeId}/invoices/${encodeURIComponent(b.invoice.number)}`} className="font-semibold text-pandan-700 underline underline-offset-4 dark:text-pandan-300">
            {t("Invoice {number}: {status}", { number: b.invoice.number, status: b.invoice.status_label })}
          </Link>
        ) : null}
        {showClicks ? (
          <span className="inline-flex items-center gap-1 text-santan-600 dark:text-santan-300">
            <MousePointerClick className="size-4" aria-hidden />
            {plural(t, b.clicks, "{count} click", "{count} clicks")}
          </span>
        ) : null}
      </div>
      {(b.status === "rejected" || b.status === "cancelled") && b.review_note ? <p className="rounded-xl bg-red-50 px-3 py-2 text-red-800 dark:bg-red-950 dark:text-red-200">{t("Note from our team: {note}", { note: b.review_note })}</p> : null}
      {b.status === "review" ? <p className="text-santan-500">{t("Our team checks bookings within a working day, then sends the invoice.")}</p> : null}
      {CANCELLABLE.has(b.status) ? (
        <button type="button" onClick={onCancel} className={`${buttonClass.quiet} self-start`}>
          {tc(t("Cancel booking"))}
        </button>
      ) : null}
    </li>
  );
}

function BookingForm({ place, slots, onBooked }: { place: BusinessFull; slots: AdSlot[]; onBooked: (message: string) => void }) {
  const t = useT();
  const tc = useTitleCase();
  const lang = useLang();
  const tomorrow = todayInMelaka(1);
  const [slotSlug, setSlotSlug] = useState(slots[0]?.slug ?? "");
  const slot = slots.find((s) => s.slug === slotSlug) ?? slots[0];
  const [sector, setSector] = useState(place.sector?.slug ?? "");
  const [area, setArea] = useState(place.area?.slug ?? "");
  const [startsOn, setStartsOn] = useState(tomorrow);
  const [endsOn, setEndsOn] = useState(() => addDays(tomorrow, Math.max((slots[0]?.min_days ?? 1) - 1, 0)));
  const [headline, setHeadline] = useState("");
  const [sectors, setSectors] = useState<Sector[]>([]);
  const [areas, setAreas] = useState<AreaGroup[]>([]);
  const [quote, setQuote] = useState<{ key: string; data: PlacementQuote | null; error: string | null } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const ids = `promote-${place.id}`;

  useEffect(() => {
    readerApi.get<{ data: Sector[] }>("public/sectors").then((r) => setSectors(r.data)).catch(() => undefined);
    readerApi.get<{ data: AreaGroup[] }>("public/areas").then((r) => setAreas(r.data)).catch(() => undefined);
  }, []);

  const input = useMemo<BookingInput | null>(() => {
    if (!slot || !startsOn || !endsOn) return null;
    return {
      slot: slot.slug,
      starts_on: startsOn,
      ends_on: endsOn,
      sector: slot.scope === "sector" ? sector || undefined : undefined,
      area: slot.scope === "area" ? area || undefined : undefined,
      headline: headline.trim() || undefined,
    };
  }, [slot, startsOn, endsOn, sector, area, headline]);
  // the price doesn't depend on the headline, so typing it doesn't ask for a new quote
  const quoteKey = input ? JSON.stringify({ ...input, headline: undefined }) : null;

  // live price: asks the API a moment after the choices stop changing
  const latest = useRef<string | null>(null);
  useEffect(() => {
    if (!quoteKey) return;
    latest.current = quoteKey;
    const timer = setTimeout(() => {
      readerApi
        .post<{ data: PlacementQuote }>(`me/businesses/${place.id}/promotions/quote`, JSON.parse(quoteKey))
        .then((r) => latest.current === quoteKey && setQuote({ key: quoteKey, data: r.data, error: null }))
        .catch((e) => latest.current === quoteKey && setQuote({ key: quoteKey, data: null, error: errorMessage(e) }));
    }, 400);
    return () => clearTimeout(timer);
  }, [quoteKey, place.id]);

  const currentQuote = quote?.key === quoteKey ? quote : null;
  const quoting = quoteKey !== null && !currentQuote;
  const preview: SponsoredItem = {
    id: "preview",
    kind: slot?.kind ?? "card",
    headline: headline.trim() || (slot?.kind === "shoutout" ? t("Your message shows here") : null),
    place: {
      slug: place.slug,
      name: place.name,
      sector: place.sector,
      area: place.area,
      rating_avg: place.rating_avg,
      rating_count: place.rating_count,
      cover: place.photos[0] ?? place.logo,
    },
  };

  function check(): boolean {
    const next: Record<string, string> = {};
    if (slot?.kind === "shoutout" && !headline.trim()) next.headline = t("Please write the shout-out text.");
    if (startsOn < tomorrow) next.starts_on = t("Bookings start tomorrow ({date}) at the earliest.", { date: formatDate(tomorrow, lang) });
    if (endsOn < startsOn) next.ends_on = t("The last day can't be before the first day.");
    if (slot?.scope === "sector" && !sector) next.sector = t("Please choose the section of Places.");
    if (slot?.scope === "area" && !area) next.area = t("Please choose the area.");
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!check()) return;
    if (currentQuote?.data && !currentQuote.data.available) {
      setFormError(currentQuote.data.message ?? t("Those dates aren't available."));
      return;
    }
    setConfirming(true);
  }

  async function book() {
    if (!input) return;
    setBusy(true);
    try {
      const r = await readerApi.post<{ message: string }>(`me/businesses/${place.id}/promotions`, input);
      setConfirming(false);
      setHeadline("");
      setQuote(null);
      onBooked(r.message);
    } catch (e) {
      setConfirming(false);
      setErrors(fieldErrors(e));
      setFormError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="booking-form flex flex-col gap-5 rounded-card border border-santan-200 bg-white p-4 sm:p-5 dark:border-santan-800 dark:bg-santan-900" onSubmit={submit} noValidate>
      {formError ? <FormMessage>{formError}</FormMessage> : null}
      <SelectField
        id={`${ids}-slot`}
        label={t("Where should it show?")}
        value={slot?.slug ?? ""}
        onChange={(e) => {
          const next = slots.find((s) => s.slug === e.target.value);
          setSlotSlug(e.target.value);
          if (next && dayCount(startsOn, endsOn) < next.min_days) setEndsOn(addDays(startsOn, next.min_days - 1));
        }}
        error={errors.slot}
      >
        {slots.map((s) => (
          <option key={s.slug} value={s.slug}>
            {t("{slot} ({price} a day)", { slot: s.name, price: s.price_per_day })}
          </option>
        ))}
      </SelectField>

      {slot?.scope === "sector" ? (
        <SelectField id={`${ids}-sector`} label={t("Which section of Places?")} value={sector} onChange={(e) => setSector(e.target.value)} error={errors.sector} hint={t("Shows at the top of that section's list.")}>
          <option value="">{t("Choose a section")}</option>
          {(sectors.length ? sectors : place.sector ? [place.sector] : []).map((s) => (
            <option key={s.slug} value={s.slug}>
              {s.name}
            </option>
          ))}
        </SelectField>
      ) : null}

      {slot?.scope === "area" ? (
        <SelectField id={`${ids}-area`} label={t("Which area?")} value={area} onChange={(e) => setArea(e.target.value)} error={errors.area} hint={t("Shows when readers look at places in that area.")}>
          <option value="">{t("Choose an area")}</option>
          {areas.length ? (
            areas.map((d) => (
              <optgroup key={d.slug} label={d.name}>
                <option value={d.slug}>{t("All of {area}", { area: d.name })}</option>
                {d.children.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            ))
          ) : place.area ? (
            <option value={place.area.slug}>{place.area.name}</option>
          ) : null}
        </SelectField>
      ) : null}

      <div className="booking-dates grid gap-4 sm:grid-cols-2">
        <Field id={`${ids}-starts`} label={tc(t("First day"))} type="date" min={tomorrow} value={startsOn} onChange={(e) => { setStartsOn(e.target.value); if (endsOn < e.target.value) setEndsOn(e.target.value); }} error={errors.starts_on} hint={t("Tomorrow at the earliest.")} required />
        <Field id={`${ids}-ends`} label={tc(t("Last day"))} type="date" min={startsOn || tomorrow} value={endsOn} onChange={(e) => setEndsOn(e.target.value)} error={errors.ends_on} hint={slot ? t("{min} to {max} days.", { min: slot.min_days, max: slot.max_days }) : undefined} required />
      </div>

      {slot ? (
        <TextAreaField
          id={`${ids}-headline`}
          label={slot.kind === "shoutout" ? tc(t("Shout-out text")) : tc(t("Short line under your name (optional)"))}
          value={headline}
          onChange={(e) => setHeadline(e.target.value.slice(0, HEADLINE_MAX))}
          maxLength={HEADLINE_MAX}
          rows={2}
          error={errors.headline}
          hint={t("{count} of {max} characters. Our team checks it before it goes up.", { count: headline.length, max: HEADLINE_MAX })}
          className="booking-headline"
        />
      ) : null}

      <div className="booking-preview flex flex-col gap-2">
        <span className="text-sm font-semibold">{tc(t("Preview"))}</span>
        {slot?.kind === "shoutout" ? <ShoutoutStrip items={[preview]} preview /> : <SponsoredCard item={preview} preview />}
      </div>

      <div className="booking-quote rounded-xl bg-santan-100 p-4 text-sm dark:bg-santan-950" aria-live="polite">
        {quoting ? (
          <span className="inline-flex items-center gap-2 text-santan-600 dark:text-santan-300">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            {t("Working out the price…")}
          </span>
        ) : currentQuote?.error ? (
          <span className="text-red-800 dark:text-red-200">{currentQuote.error}</span>
        ) : currentQuote?.data ? (
          <QuoteLines quote={currentQuote.data} />
        ) : (
          <span className="text-santan-600 dark:text-santan-300">{t("Choose the dates to see the price.")}</span>
        )}
      </div>

      <button type="submit" disabled={busy || quoting || (currentQuote?.data ? !currentQuote.data.available : false)} className={`${buttonClass.primary} self-start`}>
        {tc(t("Book"))}
      </button>

      <ConfirmDialog open={confirming} title={t("Book this promotion?")} confirmLabel={tc(t("Yes, book it"))} danger={false} busy={busy} onConfirm={book} onCancel={() => setConfirming(false)}>
        <p>
          {currentQuote?.data
            ? withNodes(t("{slot}, {start} to {end}, {total}.", { slot: slot?.name ?? "", start: formatDate(startsOn, lang), end: formatDate(endsOn, lang) }), { total: <strong>{currentQuote.data.total}</strong> })
            : t("{slot}, {start} to {end}.", { slot: slot?.name ?? "", start: formatDate(startsOn, lang), end: formatDate(endsOn, lang) })}
        </p>
        <p>{t("Our team checks the booking first (usually within a working day). Then we email the invoice; the promotion shows once it's paid. You can cancel any time before paying.")}</p>
      </ConfirmDialog>
    </form>
  );
}

function QuoteLines({ quote }: { quote: PlacementQuote }) {
  const t = useT();
  const tc = useTitleCase();
  const lang = useLang();
  if (!quote.available) {
    return (
      <div className="quote-unavailable flex flex-col gap-1 text-red-800 dark:text-red-200" role="status">
        <span className="font-semibold">{quote.message ?? t("Those dates aren't available.")}</span>
        {quote.full_days.length ? <span>{t("Fully booked: {days}", { days: quote.full_days.map((d) => formatDate(d, lang)).join(", ") })}</span> : null}
      </div>
    );
  }
  return (
    <dl className="quote-lines grid max-w-xs grid-cols-[1fr_auto] gap-x-4 gap-y-1">
      <dt>
        {plural(t, quote.days, "{count} day", "{count} days")}
      </dt>
      <dd className="text-right tabular-nums">{quote.price}</dd>
      {quote.discount ? (
        <>
          <dt>{tc(t("Plan discount ({percent}%)", { percent: quote.discount_percent }))}</dt>
          <dd className="text-right tabular-nums">−{quote.discount}</dd>
        </>
      ) : null}
      <dt className="font-bold">{tc(t("Total"))}</dt>
      <dd className="text-right font-bold tabular-nums">{quote.total}</dd>
    </dl>
  );
}

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function dayCount(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000) + 1;
}
