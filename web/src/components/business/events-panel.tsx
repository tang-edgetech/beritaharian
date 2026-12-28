"use client";

import {
  errorMessage,
  Field,
  fieldErrors,
  FormMessage,
  SubmitButton,
} from "@/components/account/auth-ui";
import { KindChip } from "@/components/events/event-cards";
import { ImagePlaceholder, MediaImage } from "@/components/news/media-image";
import { ConfirmDialog } from "@/components/site/confirm-dialog";
import Link from "@/components/site/link";
import { useLang, useT, useTitleCase } from "@/i18n/client";
import { useRouter } from "@/i18n/navigation";
import { msg } from "@/i18n/translate";
import { readerApi } from "@/lib/auth";
import {
  ctaText,
  EVENT_KINDS,
  EVENT_TZ,
  eventDateText,
  eventHref,
  kindLabel,
} from "@/lib/event-links";
import type {
  AreaGroup,
  BusinessFull,
  EventCtaKind,
  EventCtaLabel,
  EventPriceType,
  EventStatus,
  OwnerEvent,
} from "@cendol/api-client";
import {
  ArrowLeft,
  CalendarPlus,
  Eye,
  ImagePlus,
  MousePointerClick,
  Pencil,
  Trash2,
} from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

const STATUS: Record<EventStatus, { label: string; tone: string }> = {
  draft: {
    label: msg("Draft"),
    tone: "bg-santan-200 text-santan-800 dark:bg-santan-800 dark:text-santan-100",
  },
  pending: {
    label: msg("Waiting for a check"),
    tone: "bg-marigold-100 text-marigold-900 dark:bg-marigold-900 dark:text-marigold-100",
  },
  published: {
    label: msg("Live"),
    tone: "bg-pandan-100 text-pandan-800 dark:bg-pandan-900 dark:text-pandan-100",
  },
  rejected: {
    label: msg("Needs changes"),
    tone: "bg-gula-100 text-gula-800 dark:bg-gula-900 dark:text-gula-100",
  },
};

const CTA_LABELS: EventCtaLabel[] = [
  "tickets",
  "register",
  "apply",
  "book",
  "rsvp",
  "info",
  "website",
];

/** The owner's events: a list, "send one in" (view "new") and changing one (view = its id). */
export function EventsPanel({
  place,
  view,
}: {
  place: BusinessFull;
  view: string;
}) {
  if (view === "new") return <EventForm place={place} />;
  if (view) return <EventForm place={place} eventId={view} />;
  return <EventList place={place} />;
}

function EventList({ place }: { place: BusinessFull }) {
  const t = useT();
  const tc = useTitleCase();
  const lang = useLang();
  const [events, setEvents] = useState<OwnerEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    readerApi
      .get<{ data: OwnerEvent[] }>(`me/businesses/${place.id}/events`)
      .then((r) => setEvents(r.data))
      .catch((e) => setError(errorMessage(e)));
  }, [place.id]);

  return (
    <section className="owner-events flex flex-col gap-5">
      <div className="flex flex-col items-start gap-3 rounded-card bg-marigold-50 p-5 sm:flex-row sm:items-center sm:justify-between dark:bg-gula-900">
        <div>
          <h2 className="font-display text-xl font-black">
            {tc(t("Put your events in front of Melaka"))}
          </h2>
          <p className="text-sm text-santan-700 dark:text-santan-300">
            {t(
              "Free for every business. Our team checks each event, usually within a working day, then it shows on the Events page and your business page.",
            )}
          </p>
        </div>
        {place.status === "active" ? (
          <Link
            href={`/my-business/${place.id}/events/new`}
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-gula-900 px-5 font-bold text-coconut hover:bg-gula-800 dark:bg-marigold-400 dark:text-gula-900"
          >
            <CalendarPlus className="size-5" aria-hidden />
            {tc(t("Send in an event"))}
          </Link>
        ) : null}
      </div>
      {error ? <FormMessage>{error}</FormMessage> : null}
      {!events && !error ? (
        <div
          className="h-40 animate-pulse rounded-card bg-santan-100 dark:bg-santan-900"
          aria-busy
        />
      ) : null}
      {events && !events.length ? (
        <p className="rounded-card border border-dashed border-santan-300 p-6 text-center text-santan-600 dark:border-santan-700 dark:text-santan-300">
          {t("No events yet. Your first one takes about five minutes.")}
        </p>
      ) : null}
      {events?.length ? (
        <ul className="flex flex-col gap-3">
          {events.map((e) => (
            <li
              key={e.id}
              className="flex gap-3 rounded-card border border-santan-200 p-3 dark:border-santan-800"
            >
              <div className="hidden size-20 shrink-0 overflow-hidden rounded-xl sm:block">
                {e.cover ? (
                  <MediaImage
                    media={e.cover}
                    sizes="80px"
                    className="size-full object-cover"
                  />
                ) : (
                  <ImagePlaceholder className="size-full" />
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS[e.status].tone}`}
                  >
                    {e.is_over && e.status === "published"
                      ? t("Ended")
                      : t(STATUS[e.status].label)}
                  </span>
                  <KindChip kind={e.kind} />
                </div>
                <p className="truncate font-display text-lg font-black">
                  {e.title}
                </p>
                <p className="text-sm text-santan-600 dark:text-santan-300">
                  {[
                    eventDateText(lang, {
                      starts_at: e.starts_at,
                      ends_at: e.ends_at,
                      is_all_day: false,
                    }),
                    e.venue_name,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {e.status === "rejected" && e.review_note ? (
                  <p className="rounded-lg bg-gula-50 px-3 py-2 text-sm text-gula-800 dark:bg-gula-950 dark:text-gula-200">
                    {t("Our team says: {note}", { note: e.review_note })}
                  </p>
                ) : null}
                {e.status === "published" ? (
                  <p className="flex flex-wrap gap-x-4 text-sm text-santan-600 dark:text-santan-300">
                    <span className="inline-flex items-center gap-1">
                      <Eye className="size-4" aria-hidden />
                      {t("{count} views", { count: e.views })}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MousePointerClick className="size-4" aria-hidden />
                      {t("{count} button taps", { count: e.cta_clicks })}
                    </span>
                  </p>
                ) : null}
              </div>
              <div className="flex shrink-0 flex-col gap-2">
                <Link
                  href={`/my-business/${place.id}/events/${e.id}`}
                  className="inline-flex size-10 items-center justify-center rounded-full border border-santan-300 hover:bg-santan-100 dark:border-santan-700 dark:hover:bg-santan-800"
                  aria-label={t("Change {title}", { title: e.title })}
                  title={t("Change")}
                >
                  <Pencil className="size-4" aria-hidden />
                </Link>
                {e.status === "published" ? (
                  <Link
                    href={eventHref(e.slug)}
                    className="inline-flex size-10 items-center justify-center rounded-full border border-santan-300 hover:bg-santan-100 dark:border-santan-700 dark:hover:bg-santan-800"
                    aria-label={t("See it live")}
                    title={t("See it live")}
                  >
                    <Eye className="size-4" aria-hidden />
                  </Link>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

type Values = {
  title: string;
  excerpt: string;
  body_text: string;
  kind: string;
  starts_at: string;
  ends_at: string;
  is_all_day: boolean;
  schedule_note: string;
  deadline_at: string;
  venue_name: string;
  address: string;
  area: string;
  price_type: EventPriceType;
  price_text: string;
  cta_kind: EventCtaKind;
  cta_label: EventCtaLabel;
  cta_url: string;
};

const EMPTY: Values = {
  title: "",
  excerpt: "",
  body_text: "",
  kind: "community",
  starts_at: "",
  ends_at: "",
  is_all_day: false,
  schedule_note: "",
  deadline_at: "",
  venue_name: "",
  address: "",
  area: "",
  price_type: "free",
  price_text: "",
  cta_kind: "link",
  cta_label: "info",
  cta_url: "",
};

/** ISO → the value a datetime-local box wants, in Melaka time. */
function toLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: EVENT_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}
/** The box's value, read as Melaka time. */
const fromLocal = (value: string) => (value ? `${value}:00+08:00` : null);

function EventForm({
  place,
  eventId,
}: {
  place: BusinessFull;
  eventId?: string;
}) {
  const t = useT();
  const tc = useTitleCase();
  const router = useRouter();
  const [values, setValues] = useState<Values | null>(eventId ? null : EMPTY);
  const [current, setCurrent] = useState<OwnerEvent | null>(null);
  const [areas, setAreas] = useState<AreaGroup[]>([]);
  const [cover, setCover] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    readerApi
      .get<{ data: AreaGroup[] }>("public/areas")
      .then((r) => setAreas(r.data))
      .catch(() => undefined);
    if (!eventId) return;
    readerApi
      .get<{ data: OwnerEvent }>(`me/businesses/${place.id}/events/${eventId}`)
      .then(({ data: e }) => {
        setCurrent(e);
        setValues({
          title: e.title,
          excerpt: e.excerpt ?? "",
          body_text: e.body_text ?? "",
          kind: e.kind,
          starts_at: toLocal(e.starts_at),
          ends_at: toLocal(e.ends_at),
          is_all_day: Boolean(e.is_all_day),
          schedule_note: e.schedule_note ?? "",
          deadline_at: toLocal(e.deadline_at),
          venue_name: e.venue_name ?? "",
          address: e.address ?? "",
          area: e.area ?? "",
          price_type: e.price_type ?? "free",
          price_text: e.price_text ?? "",
          cta_kind: e.cta_kind === "business" ? "business" : "link",
          cta_label: e.cta_label ?? "info",
          cta_url: e.cta_url ?? "",
        });
      })
      .catch((e) => setMessage(errorMessage(e)));
  }, [place.id, eventId]);

  const set = <K extends keyof Values>(key: K, value: Values[K]) =>
    setValues((v) => (v ? { ...v, [key]: value } : v));

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!values) return;
    setBusy(true);
    setErrors({});
    setMessage(null);
    const data = {
      ...values,
      starts_at: fromLocal(values.starts_at),
      ends_at: fromLocal(values.ends_at),
      deadline_at: fromLocal(values.deadline_at),
      area: values.area || null,
      cta_url: values.cta_kind === "link" ? values.cta_url : null,
    };
    try {
      const path = eventId
        ? `me/businesses/${place.id}/events/${eventId}`
        : `me/businesses/${place.id}/events`;
      await readerApi.upload<{ message: string }>(path, {
        data_json: JSON.stringify(data),
        cover: cover ?? undefined,
      });
      router.push(`/my-business/${place.id}/events`);
    } catch (e) {
      setErrors(fieldErrors(e));
      setMessage(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await readerApi.delete(`me/businesses/${place.id}/events/${eventId}`);
      router.push(`/my-business/${place.id}/events`);
    } catch (e) {
      setMessage(errorMessage(e));
      setBusy(false);
      setConfirmDelete(false);
    }
  }

  const select =
    "h-11 w-full rounded-xl border border-santan-300 bg-white px-3 dark:border-santan-700 dark:bg-santan-950";
  const area =
    "w-full rounded-xl border border-santan-300 bg-white px-3.5 py-2.5 dark:border-santan-700 dark:bg-santan-950";

  return (
    <section className="owner-event-form flex flex-col gap-5">
      <Link
        href={`/my-business/${place.id}/events`}
        className="back-link inline-flex items-center gap-1 self-start text-sm font-semibold text-santan-600 hover:underline dark:text-santan-300"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {tc(t("Your events"))}
      </Link>
      <h2 className="font-display text-2xl font-black">
        {eventId ? tc(t("Change your event")) : tc(t("Send in an event"))}
      </h2>
      {current?.status === "published" ? (
        <FormMessage tone="success">
          {t(
            "This event is live. If you change it, it is hidden until our team checks the changes.",
          )}
        </FormMessage>
      ) : null}
      {current?.status === "rejected" && current.review_note ? (
        <FormMessage>
          {t("Our team says: {note}", { note: current.review_note })}
        </FormMessage>
      ) : null}
      {message ? <FormMessage>{message}</FormMessage> : null}
      {!values ? (
        <div
          className="h-96 animate-pulse rounded-card bg-santan-100 dark:bg-santan-900"
          aria-busy
        />
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
          <Group title={tc(t("The story"))}>
            <Field
              id="ev-title"
              label={t("Event name")}
              value={values.title}
              maxLength={140}
              required
              onChange={(e) => set("title", e.target.value)}
              error={errors.title}
            />
            <Field
              id="ev-excerpt"
              label={t("One line to make people curious")}
              value={values.excerpt}
              maxLength={300}
              onChange={(e) => set("excerpt", e.target.value)}
              error={errors.excerpt}
              hint={t(
                "Shown on the event card, e.g. Thirty roasters, latte art battles and live music.",
              )}
            />
            <Labelled
              id="ev-body"
              label={t("Tell people about it")}
              hint={t(
                "What happens, who it's for, what to bring. Leave a blank line between paragraphs.",
              )}
              error={errors.body_text}
            >
              <textarea
                id="ev-body"
                rows={8}
                maxLength={8000}
                value={values.body_text}
                onChange={(e) => set("body_text", e.target.value)}
                className={area}
              />
            </Labelled>
            <Labelled
              id="ev-kind"
              label={t("Kind of event")}
              error={errors.kind}
            >
              <select
                id="ev-kind"
                value={values.kind}
                onChange={(e) => set("kind", e.target.value)}
                className={select}
              >
                {EVENT_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {kindLabel(t, k)}
                  </option>
                ))}
              </select>
            </Labelled>
            <Labelled
              id="ev-cover"
              label={t("Cover picture")}
              hint={t(
                "Wide and bright works best: at least 800 × 400 pixels, JPG, PNG or WebP.",
              )}
              error={errors.cover}
            >
              <label
                htmlFor="ev-cover"
                className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-santan-300 p-3 hover:bg-santan-100 dark:border-santan-700 dark:hover:bg-santan-900"
              >
                {current?.cover && !cover ? (
                  <MediaImage
                    media={current.cover}
                    sizes="96px"
                    className="h-14 w-24 rounded-lg object-cover"
                  />
                ) : (
                  <ImagePlus className="size-6 text-santan-500" aria-hidden />
                )}
                <span className="text-sm font-semibold">
                  {cover
                    ? cover.name
                    : current?.cover
                      ? t("Choose a different picture")
                      : t("Choose a picture")}
                </span>
              </label>
              <input
                id="ev-cover"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => setCover(e.target.files?.[0] ?? null)}
              />
            </Labelled>
          </Group>

          <Group title={tc(t("When"))}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                id="ev-start"
                type="datetime-local"
                label={t("Starts")}
                value={values.starts_at}
                required
                onChange={(e) => set("starts_at", e.target.value)}
                error={errors.starts_at}
              />
              <Field
                id="ev-end"
                type="datetime-local"
                label={t("Ends")}
                value={values.ends_at}
                onChange={(e) => set("ends_at", e.target.value)}
                error={errors.ends_at}
              />
            </div>
            <label className="inline-flex items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={values.is_all_day}
                onChange={(e) => set("is_all_day", e.target.checked)}
                className="size-4"
              />
              {t("It runs all day (no set times)")}
            </label>
            <Field
              id="ev-schedule"
              label={t("Repeats? (optional)")}
              value={values.schedule_note}
              maxLength={120}
              onChange={(e) => set("schedule_note", e.target.value)}
              error={errors.schedule_note}
              hint={t("e.g. Every Saturday until March")}
            />
            <Field
              id="ev-deadline"
              type="datetime-local"
              label={t("Sign-ups close (optional)")}
              value={values.deadline_at}
              onChange={(e) => set("deadline_at", e.target.value)}
              error={errors.deadline_at}
              hint={t("We show a countdown so people don't miss it.")}
            />
          </Group>

          <Group title={tc(t("Where"))}>
            <Field
              id="ev-venue"
              label={t("Venue")}
              value={values.venue_name}
              maxLength={150}
              onChange={(e) => set("venue_name", e.target.value)}
              error={errors.venue_name}
            />
            <Field
              id="ev-address"
              label={t("Address")}
              value={values.address}
              maxLength={255}
              onChange={(e) => set("address", e.target.value)}
              error={errors.address}
              hint={t("Our team adds the map pin when they check it.")}
            />
            <Labelled id="ev-area" label={t("Area")} error={errors.area}>
              <select
                id="ev-area"
                value={values.area}
                onChange={(e) => set("area", e.target.value)}
                className={select}
              >
                <option value="">{t("Choose an area")}</option>
                {areas.map((g) => (
                  <optgroup key={g.slug} label={g.name}>
                    {g.children.map((a) => (
                      <option key={a.slug} value={a.slug}>
                        {a.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </Labelled>
          </Group>

          <Group title={tc(t("Joining"))}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Labelled
                id="ev-price"
                label={t("Entry")}
                error={errors.price_type}
              >
                <select
                  id="ev-price"
                  value={values.price_type}
                  onChange={(e) =>
                    set("price_type", e.target.value as EventPriceType)
                  }
                  className={select}
                >
                  <option value="free">{t("Free")}</option>
                  <option value="paid">{t("Paid")}</option>
                  <option value="donation">{t("By donation")}</option>
                </select>
              </Labelled>
              {values.price_type !== "free" ? (
                <Field
                  id="ev-price-text"
                  label={t("Price")}
                  value={values.price_text}
                  maxLength={80}
                  onChange={(e) => set("price_text", e.target.value)}
                  error={errors.price_text}
                  hint={t("e.g. RM25, or RM45 – RM70")}
                />
              ) : null}
            </div>
            <Labelled
              id="ev-cta-kind"
              label={t("Where the button goes")}
              error={errors.cta_kind}
            >
              <select
                id="ev-cta-kind"
                value={values.cta_kind}
                onChange={(e) =>
                  set("cta_kind", e.target.value as EventCtaKind)
                }
                className={select}
              >
                <option value="link">
                  {t("Our sign-up form, ticket page or website")}
                </option>
                <option value="business">
                  {t("Our business page on Cendol Satay")}
                </option>
              </select>
            </Labelled>
            {values.cta_kind === "link" ? (
              <Field
                id="ev-cta-url"
                type="url"
                label={t("Link")}
                placeholder="https://"
                value={values.cta_url}
                maxLength={500}
                onChange={(e) => set("cta_url", e.target.value)}
                error={errors.cta_url}
              />
            ) : null}
            <Labelled
              id="ev-cta-label"
              label={t("Button words")}
              error={errors.cta_label}
            >
              <select
                id="ev-cta-label"
                value={values.cta_label}
                onChange={(e) =>
                  set("cta_label", e.target.value as EventCtaLabel)
                }
                className={select}
              >
                {CTA_LABELS.map((l) => (
                  <option key={l} value={l}>
                    {tc(ctaText(t, l))}
                  </option>
                ))}
              </select>
            </Labelled>
          </Group>

          <div className="flex flex-wrap items-center gap-3">
            <SubmitButton busy={busy}>
              {eventId
                ? tc(t("Send changes for a check"))
                : tc(t("Send for a check"))}
            </SubmitButton>
            {eventId ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex h-12 items-center gap-2 rounded-full px-4 font-bold text-gula-700 hover:bg-gula-50 dark:text-gula-300 dark:hover:bg-gula-950"
              >
                <Trash2 className="size-4" aria-hidden />
                {tc(t("Delete"))}
              </button>
            ) : null}
          </div>
        </form>
      )}
      <ConfirmDialog
        open={confirmDelete}
        title={tc(t("Delete this event?"))}
        confirmLabel={tc(t("Delete"))}
        busy={busy}
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      >
        {t(
          "It comes off the Events page and your business page straight away. This can't be undone.",
        )}
      </ConfirmDialog>
    </section>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4 rounded-card border border-santan-200 p-4 dark:border-santan-800">
      <legend className="px-1 font-display text-lg font-black">{title}</legend>
      {children}
    </fieldset>
  );
}

function Labelled({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className="text-sm font-semibold text-gula-900 dark:text-coconut"
      >
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-sm text-red-700 dark:text-red-400" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-santan-500">{hint}</p>
      ) : null}
    </div>
  );
}
