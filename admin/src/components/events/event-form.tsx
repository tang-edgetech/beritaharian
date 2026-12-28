"use client";

import { Fold, hasError } from "@/components/fold";
import { LeaveGuard } from "@/components/leave-guard";
import { FormField } from "@/components/form-field";
import { BusinessPicker, type PickedBusiness } from "@/components/news/business-picker";
import { RichTextEditor } from "@/components/news/rich-text-editor";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { useAreas } from "@/lib/civic";
import { EVENT_CTA_KINDS, EVENT_CTA_LABELS, EVENT_KINDS, EVENT_PRICES, EVENT_STATUS, eventUrl, fromMelakaInput, toMelakaInput } from "@/lib/events";
import { useEnabledLanguages } from "@/lib/languages";
import { notify } from "@/lib/notify";
import { ApiError, type AdminEvent, type EventCtaKind, type EventCtaLabel, type EventKind, type EventPriceType, type RichTextNode, type TranslatedLocale } from "@cendol/api-client";
import { MapView } from "@cendol/map";
import { useQueryClient } from "@tanstack/react-query";
import { Check, ExternalLink, ImagePlus, Loader2, Save, Trash2, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";

type Translated = { title: string; excerpt: string; body: RichTextNode | null };

/** A story address or its full web address → the slug ("…/news/events/night-market-opens" → "night-market-opens"). */
const slugOf = (text: string) => text.trim().replace(/[?#].*$/, "").replace(/\/+$/, "").split("/").pop() ?? "";

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="panel-card flex flex-col gap-4">
      <div>
        <h2 className="panel-card-title">{title}</h2>
        {description ? <p className="panel-card-description">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

/** Write or edit an event: the story, when and where, how to join, and (for ones businesses send in) the check. */
export function EventForm({ event }: { event?: AdminEvent }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const languages = useEnabledLanguages();
  const areas = useAreas();
  const coverId = useId();
  const reviewing = event?.status === "pending" || event?.status === "rejected";

  const [title, setTitle] = useState(event?.title ?? "");
  const [excerpt, setExcerpt] = useState(event?.excerpt ?? "");
  const [body, setBody] = useState<RichTextNode | null>(event?.body ?? null);
  const [kind, setKind] = useState<EventKind>(event?.kind ?? "community");
  const [startsAt, setStartsAt] = useState(toMelakaInput(event?.starts_at));
  const [endsAt, setEndsAt] = useState(toMelakaInput(event?.ends_at));
  const [allDay, setAllDay] = useState(event?.is_all_day ?? false);
  const [scheduleNote, setScheduleNote] = useState(event?.schedule_note ?? "");
  const [deadlineAt, setDeadlineAt] = useState(toMelakaInput(event?.deadline_at));
  const [venue, setVenue] = useState(event?.venue_name ?? "");
  const [address, setAddress] = useState(event?.address ?? "");
  const [area, setArea] = useState(event?.area?.slug ?? "");
  const [point, setPoint] = useState(event?.latitude != null && event?.longitude != null ? { latitude: event.latitude, longitude: event.longitude } : null);
  const [organiser, setOrganiser] = useState<PickedBusiness[]>(event?.business ? [{ slug: event.business.slug, name: event.business.name }] : []);
  const [organiserName, setOrganiserName] = useState(event?.organiser_name ?? "");
  const [priceType, setPriceType] = useState<EventPriceType>(event?.price_type ?? "free");
  const [priceText, setPriceText] = useState(event?.price_text ?? "");
  const [ctaKind, setCtaKind] = useState<EventCtaKind>(event?.cta_kind ?? "link");
  const [ctaLabel, setCtaLabel] = useState<EventCtaLabel>(event?.cta_label ?? "info");
  const [ctaUrl, setCtaUrl] = useState(event?.cta_url ?? "");
  const [ctaArticle, setCtaArticle] = useState(event?.cta_article?.slug ?? "");
  const [published, setPublished] = useState(event ? event.status === "published" : false);
  const [featured, setFeatured] = useState(event?.is_featured ?? false);
  const [translated, setTranslated] = useState<Partial<Record<TranslatedLocale, Translated>>>(() =>
    Object.fromEntries(languages.map(({ code }) => [code, { title: event?.translations?.[code]?.title ?? "", excerpt: event?.translations?.[code]?.excerpt ?? "", body: event?.translations?.[code]?.body ?? null }])),
  );
  const [cover, setCover] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(event?.cover?.card ?? event?.cover?.thumb ?? null);
  const [removeCover, setRemoveCover] = useState(false);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => () => {
    if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
  }, [preview]);

  function pick(file: File | undefined) {
    if (!file) return;
    setCover(file);
    setRemoveCover(false);
    setPreview(URL.createObjectURL(file));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (!title.trim()) local.title = "Give the event a name.";
    if (!startsAt) local.starts_at = "Add when it starts.";
    if (ctaKind === "link" && !ctaUrl.trim()) local.cta_url = "Add the link readers should go to.";
    if (ctaKind === "business" && !organiser.length) local.business_slug = "Choose the business that runs it.";
    if (ctaKind === "article" && !slugOf(ctaArticle)) local.cta_article = "Paste the story's address.";
    setErrors(local);
    if (Object.keys(local).length) {
      notify.error("Please check the highlighted fields.");
      return;
    }

    const data = {
      title: title.trim(),
      excerpt: excerpt.trim(),
      body,
      kind,
      starts_at: fromMelakaInput(startsAt),
      ends_at: fromMelakaInput(endsAt),
      is_all_day: allDay,
      schedule_note: scheduleNote.trim() || null,
      deadline_at: fromMelakaInput(deadlineAt),
      venue_name: venue.trim() || null,
      address: address.trim() || null,
      area: area || null,
      latitude: point?.latitude ?? null,
      longitude: point?.longitude ?? null,
      business_slug: organiser[0]?.slug ?? null,
      organiser_name: organiser.length ? null : organiserName.trim() || null,
      price_type: priceType,
      price_text: priceType === "free" ? null : priceText.trim() || null,
      cta_kind: ctaKind,
      cta_label: ctaLabel,
      cta_url: ctaKind === "link" ? ctaUrl.trim() : null,
      cta_article: ctaKind === "article" ? slugOf(ctaArticle) : null,
      is_featured: featured,
      // ones waiting for a check keep their status; the check buttons decide
      ...(reviewing ? {} : { status: published ? "published" : "draft" }),
      translations: Object.fromEntries(Object.entries(translated).map(([code, t]) => [code, { title: t?.title.trim() ?? "", excerpt: t?.excerpt.trim() ?? "", body: t?.body ?? null }])),
    };

    setBusy(true);
    try {
      const result = await api.upload<{ message: string; data: AdminEvent }>(event ? `admin/events/${event.id}` : "admin/events", { data_json: JSON.stringify(data), cover, remove_cover: removeCover });
      notify.success(result.message);
      await queryClient.invalidateQueries({ queryKey: ["listing"] });
      queryClient.setQueryData(["event", result.data.id], result.data);
      router.push("/events");
    } catch (error) {
      if (error instanceof ApiError) setErrors(Object.fromEntries(Object.entries(error.errors).map(([k, m]) => [k, m[0]])));
      notify.error(error);
      setBusy(false);
    }
  }

  async function review(decision: "publish" | "reject") {
    if (!event) return;
    if (decision === "reject" && !note.trim()) {
      setErrors({ note: "Tell the business what to change, so they can fix it and send it again." });
      return;
    }
    setBusy(true);
    try {
      notify.success((await api.post<{ message: string }>(`admin/events/${event.id}/review`, { decision, note: note.trim() || null })).message);
      await queryClient.invalidateQueries({ queryKey: ["listing"] });
      await queryClient.invalidateQueries({ queryKey: ["event", event.id] });
      router.push("/events/review");
    } catch (error) {
      notify.error(error);
      setBusy(false);
    }
  }

  const cta = EVENT_CTA_KINDS.find((k) => k.value === ctaKind);

  return (
    <form onSubmit={submit} noValidate className="event-form grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <LeaveGuard />
      <fieldset className="flex min-w-0 flex-col gap-4" disabled={busy}>
        <legend className="sr-only">Event</legend>
        <Section title="The Story" description="Written like a short blog post: a picture that makes people stop, a line that makes them curious, then the details.">
          <FormField id="event-title" label="Event Name" hint={`${title.length}/140`} error={errors.title}>
            <Input id="event-title" value={title} maxLength={140} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Jonker Walk Coffee Fest" />
          </FormField>
          <FormField id="event-excerpt" label="Teaser" hint={`One line for the cards. ${excerpt.length}/300`} error={errors.excerpt}>
            <Textarea id="event-excerpt" value={excerpt} maxLength={300} rows={2} onChange={(e) => setExcerpt(e.target.value)} placeholder="Thirty roasters, latte art battles and live music." />
          </FormField>
          <FormField id={coverId} label="Cover Picture" hint="Wide works best: at least 800 × 400 (1600 × 900 is ideal). JPG, PNG or WebP, up to 10 MB." error={errors.cover}>
            <span className="flex flex-col gap-2">
              <label htmlFor={coverId} className="group relative flex aspect-[16/9] w-full max-w-xl cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-dashed bg-muted">
                {preview && !removeCover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={preview} alt="" className="size-full object-cover" />
                ) : (
                  <span className="flex flex-col items-center gap-1 text-sm text-muted-foreground">
                    <ImagePlus className="size-6" aria-hidden />
                    Choose a picture
                  </span>
                )}
                <input id={coverId} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
              </label>
              {preview && !removeCover && event?.cover ? (
                <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => { setRemoveCover(true); setCover(null); }}>
                  <Trash2 />
                  Remove Picture
                </Button>
              ) : null}
            </span>
          </FormField>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="event-body">Write-Up</Label>
            <RichTextEditor id="event-body" value={body} onChange={setBody} placeholder="What happens, who it's for, what to bring…" uploadPath="admin/events/media" />
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">Kind</span>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Kind">
              {EVENT_KINDS.map((k) => (
                <label key={k.value} className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm ${kind === k.value ? "border-primary bg-primary/10 font-medium" : ""}`}>
                  <input type="radio" name="event-kind" value={k.value} checked={kind === k.value} onChange={() => setKind(k.value)} className="sr-only" />
                  {k.label}
                </label>
              ))}
            </div>
          </div>
        </Section>

        <Section title="When" description="Melaka time.">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="event-start" label="Starts" error={errors.starts_at}>
              <Input id="event-start" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
            </FormField>
            <FormField id="event-end" label="Ends (optional)" error={errors.ends_at}>
              <Input id="event-end" type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
            </FormField>
          </div>
          <div className="flex items-center justify-between gap-4">
            <Label htmlFor="event-all-day" className="font-normal">All day (no set times)</Label>
            <Switch id="event-all-day" checked={allDay} onCheckedChange={setAllDay} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="event-schedule" label="Repeats (optional)" hint="e.g. Every Saturday until March" error={errors.schedule_note}>
              <Input id="event-schedule" value={scheduleNote} maxLength={120} onChange={(e) => setScheduleNote(e.target.value)} />
            </FormField>
            <FormField id="event-deadline" label="Sign-Ups Close (optional)" hint="Readers see a countdown." error={errors.deadline_at}>
              <Input id="event-deadline" type="datetime-local" value={deadlineAt} onChange={(e) => setDeadlineAt(e.target.value)} />
            </FormField>
          </div>
        </Section>

        <Section title="Where">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="event-venue" label="Venue" error={errors.venue_name}>
              <Input id="event-venue" value={venue} maxLength={150} onChange={(e) => setVenue(e.target.value)} placeholder="e.g. Dataran Pahlawan" />
            </FormField>
            <FormField id="event-area" label="Area" error={errors.area}>
              <Select value={area || "none"} onValueChange={(v) => setArea(v === "none" ? "" : v)}>
                <SelectTrigger id="event-area" className="w-full">
                  <SelectValue placeholder="Choose an area" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Not Set</SelectItem>
                  {(areas.data ?? []).map((district) => (
                    <SelectGroup key={district.slug}>
                      <SelectLabel>{district.name}</SelectLabel>
                      <SelectItem value={district.slug}>All of {district.name}</SelectItem>
                      {district.children.map((a) => (
                        <SelectItem key={a.slug} value={a.slug}>
                          {a.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </div>
          <FormField id="event-address" label="Address" error={errors.address}>
            <Input id="event-address" value={address} maxLength={255} onChange={(e) => setAddress(e.target.value)} />
          </FormField>
          <div className="flex flex-col gap-2">
            <MapView label="Map for the event. Click to place the pin, or drag it." className="h-64 rounded-lg border" picker={{ value: point, onChange: (p) => setPoint({ latitude: p.latitude, longitude: p.longitude }) }} />
            <p className={errors.latitude || errors.longitude ? "field-error" : "field-hint"}>
              {errors.latitude ?? errors.longitude ?? (point ? `Pinned at ${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}.` : "Click the map where it happens, so readers get directions.")}
            </p>
            {point ? (
              <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => setPoint(null)}>
                <Trash2 />
                Remove Pin
              </Button>
            ) : null}
          </div>
        </Section>

        <Section title="Joining" description={cta?.hint}>
          <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Where the button goes">
            {EVENT_CTA_KINDS.map((k) => (
              <label key={k.value} className={`flex cursor-pointer flex-col gap-0.5 rounded-lg border p-3 text-sm ${ctaKind === k.value ? "border-primary bg-primary/5" : ""}`}>
                <input type="radio" name="event-cta-kind" value={k.value} checked={ctaKind === k.value} onChange={() => setCtaKind(k.value)} className="sr-only" />
                <span className="font-medium">{k.label}</span>
              </label>
            ))}
          </div>
          {ctaKind === "link" ? (
            <FormField id="event-cta-url" label="Link" error={errors.cta_url}>
              <Input id="event-cta-url" type="url" inputMode="url" value={ctaUrl} maxLength={500} onChange={(e) => setCtaUrl(e.target.value)} placeholder="https://tickets.example.com/…" />
            </FormField>
          ) : null}
          {ctaKind === "article" ? (
            <FormField id="event-cta-article" label="Story Address" hint="Paste the story's web address from the website." error={errors.cta_article}>
              <Input id="event-cta-article" value={ctaArticle} onChange={(e) => setCtaArticle(e.target.value)} placeholder="https://…/news/events/…" />
            </FormField>
          ) : null}
          {ctaKind !== "none" ? (
            <FormField id="event-cta-label" label="Button Words" error={errors.cta_label}>
              <Select value={ctaLabel} onValueChange={(v) => setCtaLabel(v as EventCtaLabel)}>
                <SelectTrigger id="event-cta-label" className="w-full sm:w-72">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EVENT_CTA_LABELS.map((l) => (
                    <SelectItem key={l.value} value={l.value}>
                      {l.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="event-price" label="Entry">
              <Select value={priceType} onValueChange={(v) => setPriceType(v as EventPriceType)}>
                <SelectTrigger id="event-price" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EVENT_PRICES.map((p) => (
                    <SelectItem key={p.value} value={p.value}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            {priceType !== "free" ? (
              <FormField id="event-price-text" label="Price" hint="e.g. RM25, or RM45 – RM70" error={errors.price_text}>
                <Input id="event-price-text" value={priceText} maxLength={80} onChange={(e) => setPriceText(e.target.value)} />
              </FormField>
            ) : null}
          </div>
        </Section>

        {languages.map(({ code, title: label }) => {
          const t = translated[code] ?? { title: "", excerpt: "", body: null };
          const put = (next: Partial<Translated>) => setTranslated((all) => ({ ...all, [code]: { ...t, ...next } }));
          return (
            <Fold key={code} title={`${label} (Optional)`} summary={t.title.trim() ? "Added" : "Not added. Readers see the English."} error={hasError(errors, `translations.${code}`)}>
              <FormField id={`event-${code}-title`} label="Event Name" error={errors[`translations.${code}.title`]}>
                <Input id={`event-${code}-title`} lang={code} value={t.title} maxLength={140} onChange={(e) => put({ title: e.target.value })} />
              </FormField>
              <FormField id={`event-${code}-excerpt`} label="Teaser" error={errors[`translations.${code}.excerpt`]}>
                <Textarea id={`event-${code}-excerpt`} lang={code} value={t.excerpt} maxLength={300} rows={2} onChange={(e) => put({ excerpt: e.target.value })} />
              </FormField>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`event-${code}-body`}>Write-Up</Label>
                <RichTextEditor id={`event-${code}-body`} lang={code === "zh" ? "zh-Hans" : code} value={t.body} onChange={(doc) => put({ body: doc })} placeholder="Translation of the write-up…" uploadPath="admin/events/media" />
              </div>
            </Fold>
          );
        })}
      </fieldset>

      <aside className="flex flex-col gap-4 xl:sticky xl:top-4">
        {event && reviewing ? (
          <section className="panel-card flex flex-col gap-3 border-marigold-300">
            <div className="flex items-center justify-between gap-2">
              <h2 className="panel-card-title">Check This Event</h2>
              <StatusBadge tone={EVENT_STATUS[event.status].tone}>{EVENT_STATUS[event.status].label}</StatusBadge>
            </div>
            <p className="text-sm text-muted-foreground">
              Sent in by {event.submitted_by?.name ?? "a business"}
              {event.business ? ` for ${event.business.name}` : ""}. Check the dates, the link and the picture. Add the map pin if it&apos;s missing, save, then publish.
            </p>
            {event.status === "rejected" && event.review_note ? <p className="rounded-md bg-muted p-2 text-sm">Last note: {event.review_note}</p> : null}
            <FormField id="event-note" label="Note to the Business (to send it back)" error={errors.note}>
              <Textarea id="event-note" value={note} maxLength={1000} rows={3} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Please add the ticket price." />
            </FormField>
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={() => review("publish")} disabled={busy || event.status !== "pending"}>
                <Check />
                Publish
              </Button>
              <Button type="button" variant="outline" onClick={() => review("reject")} disabled={busy || event.status !== "pending"}>
                <Undo2 />
                Send Back
              </Button>
            </div>
          </section>
        ) : null}

        <section className="panel-card flex flex-col gap-4">
          {!reviewing ? (
            <div className="flex items-start justify-between gap-4">
              <Label htmlFor="event-live" className="flex flex-col items-start gap-0.5 font-normal">
                <span className="font-medium">Live on the Website</span>
                <span className="text-xs text-muted-foreground">Off keeps it as a draft.</span>
              </Label>
              <Switch id="event-live" checked={published} onCheckedChange={setPublished} />
            </div>
          ) : null}
          <div className="flex items-start justify-between gap-4">
            <Label htmlFor="event-featured" className="flex flex-col items-start gap-0.5 font-normal">
              <span className="font-medium">Featured</span>
              <span className="text-xs text-muted-foreground">Shown big at the top of the Events page.</span>
            </Label>
            <Switch id="event-featured" checked={featured} onCheckedChange={setFeatured} />
          </div>
          <FormField id="event-organiser" label="Organiser on Cendol Satay" hint="Their logo shows on the event, and the event shows on their business page." error={errors.business_slug}>
            <BusinessPicker id="event-organiser" value={organiser} onChange={setOrganiser} max={1} disabled={busy} />
          </FormField>
          {!organiser.length ? (
            <FormField id="event-organiser-name" label="Or Organiser Name" hint="When they're not on Cendol Satay." error={errors.organiser_name}>
              <Input id="event-organiser-name" value={organiserName} maxLength={150} onChange={(e) => setOrganiserName(e.target.value)} />
            </FormField>
          ) : null}
          <Button type="submit" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Save />}
            {event ? "Save Event" : "Add Event"}
          </Button>
          {event?.status === "published" ? (
            <Button asChild variant="outline">
              <a href={eventUrl(event.slug)} target="_blank" rel="noreferrer">
                <ExternalLink />
                See It on the Website
              </a>
            </Button>
          ) : null}
        </section>
      </aside>
    </form>
  );
}
