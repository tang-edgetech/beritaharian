"use client";

import { Fold, hasError } from "@/components/fold";
import { LeaveGuard } from "@/components/leave-guard";
import { FormField } from "@/components/form-field";
import { BusinessPicker, type PickedBusiness } from "@/components/news/business-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { BANNER_ACTIONS } from "@/lib/banners";
import { useEnabledLanguages } from "@/lib/languages";
import { notify } from "@/lib/notify";
import {
  POPUP_CLOSE_STYLES,
  POPUP_DEFAULTS,
  POPUP_FREQUENCIES,
  POPUP_LAYOUTS,
  POPUP_PAGES,
  POPUP_POSITIONS,
  POPUP_SIZES,
  POPUP_TRANSITIONS,
  POPUP_TRIGGERS,
  frequencySummary,
  labelOf,
  triggerSummary,
} from "@/lib/popups";
import { ApiError, type AdminPopup, type BannerAction, type PopupSettings, type TranslatedLocale } from "@cendol/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Loader2, Play, Save, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { PopupPreview } from "./popup-preview";

type Texts = { title: string; body: string; button_label: string };

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const VALUE_LABEL: Record<BannerAction, string> = { link: "Page or web address", new_tab: "Web address", whatsapp: "WhatsApp number", email: "E-mail address", none: "" };
const VALUE_PLACEHOLDER: Record<BannerAction, string> = { link: "/events or https://…", new_tab: "https://example.com/promo", whatsapp: "012-345 6789", email: "sales@example.com", none: "" };
const LANGS = [
  { value: "en", label: "English" },
  { value: "ms", label: "Bahasa Melayu" },
  { value: "zh", label: "中文" },
] as const;

/** One choice in a row of cards (a radio group styled like the banner form's). */
function Choices<T extends string>({ name, label, value, options, onChange, columns = "sm:grid-cols-2", extra }: { name: string; label: string; value: T; options: { value: T; label: string; hint?: string }[]; onChange: (v: T) => void; columns?: string; extra?: (v: T) => ReactNode }) {
  return (
    <div className={`popup-choices grid gap-2 ${columns}`} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <label key={o.value} className={`flex cursor-pointer flex-col gap-0.5 rounded-lg border p-3 text-sm ${value === o.value ? "border-primary bg-primary/5" : ""}`}>
          <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="sr-only" />
          <span className="flex items-center justify-between gap-2 font-medium">
            {o.label}
            {extra?.(o.value)}
          </span>
          {o.hint ? <span className="text-xs text-muted-foreground">{o.hint}</span> : null}
        </label>
      ))}
    </div>
  );
}

function Toggle({ id, label, hint, checked, onChange }: { id: string; label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <Label htmlFor={id} className="flex flex-col items-start gap-0.5 font-normal">
        <span className="font-medium">{label}</span>
        {hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}
      </Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function Range({ id, label, hint, value, min, max, step = 1, unit, onChange }: { id: string; label: string; hint?: string; value: number; min: number; max: number; step?: number; unit: string; onChange: (v: number) => void }) {
  return (
    <FormField id={id} label={`${label}: ${value}${unit}`} hint={hint}>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-primary" />
    </FormField>
  );
}

function NumberBox({ id, label, hint, value, min, max, onChange, error }: { id: string; label: string; hint?: string; value: number; min: number; max: number; onChange: (v: number) => void; error?: string }) {
  return (
    <FormField id={id} label={label} hint={hint} error={error}>
      <Input id={id} type="number" inputMode="numeric" min={min} max={max} value={value} onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value) || 0)))} className="max-w-32" />
    </FormField>
  );
}

function Colour({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <FormField id={id} label={label}>
      <span className="flex items-center gap-2">
        <input id={id} type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-9 w-12 cursor-pointer rounded-md border bg-background p-1" />
        <Input aria-label={`${label} code`} value={value} maxLength={7} onChange={(e) => /^#[0-9a-fA-F]{0,6}$/.test(e.target.value) && onChange(e.target.value)} className="max-w-28 font-mono" />
      </span>
    </FormField>
  );
}

const linesOf = (text: string) => text.split(/\n+/).map((l) => l.trim()).filter(Boolean);

/** Add or edit a landing popup: content, what a tap does, look, transition, when it opens, where, how it closes and how often. */
export function PopupForm({ popup }: { popup?: AdminPopup }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const languages = useEnabledLanguages();
  const fileId = useId();
  const [name, setName] = useState(popup?.name ?? "");
  const [texts, setTexts] = useState<Texts>({ title: popup?.title ?? "", body: popup?.body ?? "", button_label: popup?.button_label ?? "" });
  const [translated, setTranslated] = useState<Partial<Record<TranslatedLocale, Texts>>>(() =>
    Object.fromEntries(languages.map(({ code }) => [code, { title: popup?.translations?.[code]?.title ?? "", body: popup?.translations?.[code]?.body ?? "", button_label: popup?.translations?.[code]?.button_label ?? "" }])),
  );
  const [s, setS] = useState<PopupSettings>(popup?.settings ?? POPUP_DEFAULTS);
  const set = <K extends keyof PopupSettings>(key: K, value: PopupSettings[K]) => setS((all) => ({ ...all, [key]: value }));
  const [includes, setIncludes] = useState((popup?.settings.include_paths ?? []).join("\n"));
  const [excludes, setExcludes] = useState((popup?.settings.exclude_paths ?? []).join("\n"));
  const [advertiser, setAdvertiser] = useState<PickedBusiness[]>(popup?.business ? [{ slug: popup.business.slug, name: popup.business.name }] : []);
  const [action, setAction] = useState<BannerAction>(popup?.action_type ?? "link");
  const [value, setValue] = useState(popup?.action_value ?? "");
  const [message, setMessage] = useState(popup?.action_message ?? "");
  const [sponsored, setSponsored] = useState(popup?.is_sponsored ?? false);
  const [active, setActive] = useState(popup?.is_active ?? true);
  const [priority, setPriority] = useState(popup?.priority ?? 0);
  const [startsAt, setStartsAt] = useState(toLocalInput(popup?.starts_at ?? null));
  const [endsAt, setEndsAt] = useState(toLocalInput(popup?.ends_at ?? null));
  const [image, setImage] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [preview, setPreview] = useState<string | null>(popup?.image?.large ?? popup?.image?.card ?? null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => () => (preview?.startsWith("blob:") ? URL.revokeObjectURL(preview) : undefined), [preview]);

  function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setErrors((e) => ({ ...e, image: "The picture is over 8 MB. Please use a smaller one." }));
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      if (img.naturalWidth < 400 || img.naturalHeight < 300) {
        setErrors((e) => ({ ...e, image: `This picture is ${img.naturalWidth} × ${img.naturalHeight}. A popup needs at least 400 × 300.` }));
        URL.revokeObjectURL(url);
        return;
      }
      setErrors((e) => ({ ...e, image: "" }));
      setImage(file);
      setRemoveImage(false);
      setPreview(url);
    };
    img.src = url;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const local: Record<string, string> = {};
    const hasPicture = Boolean(preview) && !removeImage;
    if (!name.trim()) local.name = "Give the popup a name, so staff can find it.";
    if (s.layout !== "text" && !hasPicture) local.image = s.layout === "image" ? "A picture-only popup needs a picture." : "Add a picture, or choose the “Words Only” layout.";
    if (s.layout !== "image" && !texts.title.trim() && !texts.body.trim()) local.title = "Add a title or a message, or choose the “Picture Only” layout.";
    if (action !== "none" && !value.trim()) local.action_value = "Add where the popup should go.";
    if (s.pages === "choose" && !s.sections.length && !linesOf(includes).length) local.pages = "Choose at least one part of the site, or add a page address.";
    const badPath = [...linesOf(includes), ...linesOf(excludes)].find((p) => !p.startsWith("/"));
    if (badPath) local.paths = `“${badPath}” should start with a slash, e.g. /news/events or /business/*.`;
    setErrors(local);
    if (Object.keys(local).length) {
      notify.error("Please check the highlighted fields.");
      return;
    }

    const settings: PopupSettings = { ...s, include_paths: linesOf(includes), exclude_paths: linesOf(excludes) };
    const fields: Record<string, string | number | boolean | Blob | null> = {
      name: name.trim(),
      title: texts.title.trim(),
      body: texts.body.trim(),
      button_label: texts.button_label.trim(),
      action_type: action,
      action_value: action === "none" ? "" : value.trim(),
      action_message: message.trim(),
      business_slug: advertiser[0]?.slug ?? "",
      is_sponsored: sponsored,
      is_active: active,
      priority,
      starts_at: startsAt ? new Date(startsAt).toISOString() : "",
      ends_at: endsAt ? new Date(endsAt).toISOString() : "",
      settings_json: JSON.stringify(settings),
      remove_image: removeImage,
      image,
    };
    for (const [code, t] of Object.entries(translated)) {
      for (const [key, text] of Object.entries(t ?? {})) fields[`translations[${code}][${key}]`] = text.trim();
    }

    setBusy(true);
    try {
      const result = await api.upload<{ message: string; data: AdminPopup }>(popup ? `admin/popups/${popup.id}` : "admin/popups", fields);
      notify.success(result.message);
      await queryClient.invalidateQueries({ queryKey: ["listing"] });
      queryClient.setQueryData(["popup", result.data.id], result.data);
      router.push("/popups");
    } catch (error) {
      if (error instanceof ApiError) setErrors(Object.fromEntries(Object.entries(error.errors).map(([k, m]) => [k.replace(/^settings\./, ""), m[0]])));
      notify.error(error);
      setBusy(false);
    }
  }

  const chosen = BANNER_ACTIONS.find((a) => a.value === action);
  const needsStorage = s.frequency !== "always" || s.max_shows > 0 || s.dont_show_again;
  const usesBrowserStorage = s.frequency === "period" || s.frequency === "once" || (s.frequency === "always" && needsStorage);
  const pictureShown = preview && !removeImage ? preview : null;

  return (
    <form onSubmit={submit} noValidate className="popup-form grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,1fr)_26rem]">
      <LeaveGuard />
      <div className="flex flex-col gap-4">
        <fieldset className="panel-card flex flex-col gap-5" disabled={busy}>
          <legend className="sr-only">Content</legend>
          <h2 className="panel-card-title">Content</h2>
          <FormField id="popup-name" label="Name (staff only)" hint="To find it in the list, e.g. “Durian Fest – Dec top ad”." error={errors.name}>
            <Input id="popup-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
          </FormField>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">Layout</span>
            <Choices name="popup-layout" label="Layout" value={s.layout} options={POPUP_LAYOUTS} onChange={(v) => set("layout", v)} />
          </div>
          {s.layout !== "text" ? (
            <FormField id={fileId} label="Picture" hint="JPG, PNG, WebP or GIF, up to 8 MB, at least 400 × 300. Square (1080 × 1080) or upright (1080 × 1350) suit phones best." error={errors.image}>
              <span className="flex flex-col gap-2">
                <label htmlFor={fileId} className="popup-image-pick group relative flex aspect-square max-h-72 w-full max-w-72 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-dashed bg-muted">
                  {pictureShown ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={pictureShown} alt="" className="size-full object-contain" />
                  ) : (
                    <span className="flex flex-col items-center gap-1 text-sm text-muted-foreground">
                      <ImagePlus className="size-6" aria-hidden />
                      Choose a picture
                    </span>
                  )}
                  {pictureShown ? <span className="absolute right-2 bottom-2 rounded-md bg-background/90 px-2 py-1 text-xs font-medium opacity-0 group-hover:opacity-100">Change Picture</span> : null}
                  <input id={fileId} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" onChange={pick} />
                </label>
                {pictureShown && popup?.image ? (
                  <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => { setRemoveImage(true); setImage(null); }}>
                    <Trash2 />
                    Remove Picture
                  </Button>
                ) : null}
              </span>
            </FormField>
          ) : null}
          {s.layout !== "image" ? (
            <>
              <FormField id="popup-title" label="Title" hint={`${texts.title.length}/90`} error={errors.title}>
                <Input id="popup-title" value={texts.title} maxLength={90} onChange={(e) => setTexts({ ...texts, title: e.target.value })} placeholder="e.g. Durian season is here" />
              </FormField>
              <FormField id="popup-body" label="Message (optional)" hint={`${texts.body.length}/400`} error={errors.body}>
                <Textarea id="popup-body" value={texts.body} maxLength={400} rows={3} onChange={(e) => setTexts({ ...texts, body: e.target.value })} />
              </FormField>
              <FormField id="popup-button" label="Button Words (optional)" hint="Leave blank for a sensible default, e.g. “Chat on WhatsApp”." error={errors.button_label}>
                <Input id="popup-button" value={texts.button_label} maxLength={30} onChange={(e) => setTexts({ ...texts, button_label: e.target.value })} placeholder="Find out more" />
              </FormField>
            </>
          ) : null}
        </fieldset>

        <fieldset className="panel-card flex flex-col gap-4" disabled={busy}>
          <legend className="sr-only">On tap</legend>
          <div>
            <h2 className="panel-card-title">When Readers Tap It</h2>
            <p className="panel-card-description">{chosen?.hint}</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="When Readers Tap It">
            {BANNER_ACTIONS.map((a) => (
              <label key={a.value} className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm ${action === a.value ? "border-primary bg-primary/5 font-medium" : ""}`}>
                <input type="radio" name="popup-action" value={a.value} checked={action === a.value} onChange={() => setAction(a.value)} className="sr-only" />
                <a.icon className="size-4 shrink-0" aria-hidden />
                {a.label}
              </label>
            ))}
          </div>
          {action !== "none" ? (
            <FormField id="popup-value" label={VALUE_LABEL[action]} error={errors.action_value}>
              <Input id="popup-value" value={value} onChange={(e) => setValue(e.target.value)} placeholder={VALUE_PLACEHOLDER[action]} inputMode={action === "whatsapp" ? "tel" : action === "email" ? "email" : "url"} />
            </FormField>
          ) : null}
          {action === "whatsapp" || action === "email" ? (
            <FormField id="popup-message" label={action === "whatsapp" ? "Greeting typed in for them (optional)" : "E-mail subject (optional)"} error={errors.action_message}>
              <Input id="popup-message" value={message} maxLength={300} onChange={(e) => setMessage(e.target.value)} />
            </FormField>
          ) : null}
        </fieldset>

        <p className="popup-ready px-1 text-sm text-muted-foreground">The rest is already set for you. Change it only if you need to.</p>
        <Fold title="Look" disabled={busy} summary={`${labelOf(POPUP_SIZES, s.size)}, ${labelOf(POPUP_POSITIONS, s.position).toLowerCase()} of the screen`}>
            <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">Size</span>
            <Choices name="popup-size" label="Size" value={s.size} options={POPUP_SIZES} onChange={(v) => set("size", v)} columns="grid-cols-2 sm:grid-cols-4" />
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">Where on the Screen</span>
            <Choices name="popup-position" label="Where on the Screen" value={s.position} options={POPUP_POSITIONS} onChange={(v) => set("position", v)} columns="grid-cols-2 sm:grid-cols-5" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Colour id="popup-bg" label="Background" value={s.background} onChange={(v) => set("background", v)} />
            <Colour id="popup-text" label="Words" value={s.text_color} onChange={(v) => set("text_color", v)} />
            <Colour id="popup-btn" label="Button" value={s.button_color} onChange={(v) => set("button_color", v)} />
            <Colour id="popup-btn-text" label="Button Words" value={s.button_text_color} onChange={(v) => set("button_text_color", v)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Range id="popup-radius" label="Rounded Corners" value={s.radius} min={0} max={40} unit=" px" onChange={(v) => set("radius", v)} />
            <Range id="popup-overlay" label="Darken the Page Behind" hint="0 leaves the page as it is, and readers can keep scrolling." value={s.overlay} min={0} max={90} step={5} unit="%" onChange={(v) => set("overlay", v)} />
          </div>
          <Toggle id="popup-blur" label="Blur the Page Behind" checked={s.overlay_blur} onChange={(v) => set("overlay_blur", v)} />
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">Close Button</span>
            <Choices name="popup-close-style" label="Close Button" value={s.close_style} options={POPUP_CLOSE_STYLES} onChange={(v) => set("close_style", v)} columns="sm:grid-cols-3" />
          </div>
        </Fold>

        <Fold title="Movement" disabled={busy} summary={labelOf(POPUP_TRANSITIONS, s.transition)}>
            <p className="panel-card-description">How it comes in; it leaves the same way. Choose one to watch it in the preview.</p>
          <Choices
            name="popup-transition"
            label="Transition"
            value={s.transition}
            options={POPUP_TRANSITIONS}
            onChange={(v) => set("transition", v)}
            columns="grid-cols-2 sm:grid-cols-3"
            extra={(v) => (v === s.transition ? <Play className="size-3.5 text-primary" aria-hidden /> : null)}
          />
          <Range id="popup-duration" label="Speed" hint="About 300–500 ms feels natural." value={s.duration} min={100} max={2000} step={50} unit=" ms" onChange={(v) => set("duration", v)} />
        </Fold>

        <Fold title="When It Opens" disabled={busy} summary={triggerSummary(s)} error={hasError(errors, "delay_seconds")}>
            <Choices name="popup-trigger" label="When It Opens" value={s.trigger} options={POPUP_TRIGGERS} onChange={(v) => set("trigger", v)} columns="sm:grid-cols-3" />
          {s.trigger === "delay" ? <NumberBox id="popup-delay" label="Seconds After the Page Opens" value={s.delay_seconds} min={0} max={300} onChange={(v) => set("delay_seconds", v)} error={errors.delay_seconds} /> : null}
          {s.trigger === "scroll" ? <Range id="popup-scroll" label="How Far Down the Page" value={s.scroll_percent} min={5} max={100} step={5} unit="%" onChange={(v) => set("scroll_percent", v)} /> : null}
          {s.trigger === "pageviews" ? <NumberBox id="popup-pageviews" label="From Page Number (in one visit)" value={s.pageviews} min={1} max={50} onChange={(v) => set("pageviews", v)} /> : null}
          {s.trigger === "idle" ? <NumberBox id="popup-idle" label="Seconds Without Scrolling or Typing" value={s.idle_seconds} min={5} max={600} onChange={(v) => set("idle_seconds", v)} /> : null}
        </Fold>

        <Fold title="Where and to Whom" disabled={busy} summary={`${s.pages === "all" ? "Every page" : "Only some pages"}, ${s.audience === "all" ? "everyone" : s.audience === "signed_in" ? "signed-in readers" : "signed-out readers"}`} error={hasError(errors, "pages", "paths", "exclude_paths", "include_paths")}>
            <Choices
            name="popup-pages"
            label="Pages"
            value={s.pages}
            options={[
              { value: "all", label: "Every Page", hint: "Anywhere on the site, except the pages you leave out below." },
              { value: "choose", label: "Only Some Pages", hint: "The parts of the site you tick, and any page addresses you add." },
            ]}
            onChange={(v) => set("pages", v)}
          />
          {s.pages === "choose" ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-2" role="group" aria-label="Parts of the site">
                {POPUP_PAGES.map((p) => {
                  const on = s.sections.includes(p.value);
                  return (
                    <label key={p.value} className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${on ? "border-primary bg-primary/5 font-medium" : ""}`}>
                      <input type="checkbox" className="accent-primary" checked={on} onChange={() => set("sections", on ? s.sections.filter((x) => x !== p.value) : [...s.sections, p.value])} />
                      {p.label}
                    </label>
                  );
                })}
              </div>
              <FormField id="popup-include" label="Also on These Pages (optional)" hint="One address per line. End with * for everything under it, e.g. /business/category/*." error={errors.pages}>
                <Textarea id="popup-include" rows={2} value={includes} onChange={(e) => setIncludes(e.target.value)} placeholder="/news/events/*" className="font-mono" />
              </FormField>
            </div>
          ) : null}
          <FormField id="popup-exclude" label="Never on These Pages (optional)" hint="One address per line, e.g. /report or /account/*." error={errors.paths ?? errors["exclude_paths.0"]}>
            <Textarea id="popup-exclude" rows={2} value={excludes} onChange={(e) => setExcludes(e.target.value)} placeholder="/report" className="font-mono" />
          </FormField>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">Devices</span>
              <Choices
                name="popup-devices"
                label="Devices"
                value={s.devices}
                options={[
                  { value: "all", label: "All" },
                  { value: "mobile", label: "Phones" },
                  { value: "desktop", label: "Computers" },
                ]}
                onChange={(v) => set("devices", v)}
                columns="grid-cols-3"
              />
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">Readers</span>
              <Choices
                name="popup-audience"
                label="Readers"
                value={s.audience}
                options={[
                  { value: "all", label: "Everyone" },
                  { value: "signed_out", label: "Signed Out" },
                  { value: "signed_in", label: "Signed In" },
                ]}
                onChange={(v) => set("audience", v)}
                columns="grid-cols-3"
              />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">Languages</span>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Languages">
              {LANGS.map((l) => {
                const on = s.languages.includes(l.value);
                return (
                  <label key={l.value} className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${on ? "border-primary bg-primary/5 font-medium" : ""}`}>
                    <input type="checkbox" className="accent-primary" checked={on} onChange={() => set("languages", on ? s.languages.filter((x) => x !== l.value) : [...s.languages, l.value])} />
                    {l.label}
                  </label>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground">None ticked: every language.</p>
          </div>
        </Fold>

        <Fold title="Closing" disabled={busy} summary={s.auto_close ? `Closes by itself after ${s.auto_close} seconds` : "Readers close it themselves"}>
            <Toggle id="popup-backdrop" label="Close When Tapping Outside" checked={s.close_on_backdrop} onChange={(v) => set("close_on_backdrop", v)} />
          <Toggle id="popup-esc" label="Close With the Esc Key" checked={s.close_on_esc} onChange={(v) => set("close_on_esc", v)} />
          <Toggle id="popup-after-click" label="Close After a Tap on the Advert" checked={s.close_after_click} onChange={(v) => set("close_after_click", v)} />
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberBox id="popup-close-delay" label="Show the Close Button After (s)" hint="0 shows it straight away. Keep it short; readers dislike being trapped." value={s.close_delay} min={0} max={30} onChange={(v) => set("close_delay", v)} />
            <NumberBox id="popup-auto-close" label="Close by Itself After (s)" hint="0 keeps it open until the reader closes it." value={s.auto_close} min={0} max={600} onChange={(v) => set("auto_close", v)} />
          </div>
        </Fold>

        <Fold title="How Often" disabled={busy} summary={frequencySummary(s)}>
            <Choices name="popup-frequency" label="How Often" value={s.frequency} options={POPUP_FREQUENCIES} onChange={(v) => set("frequency", v)} />
          {s.frequency === "period" ? (
            <div className="flex flex-wrap items-end gap-3">
              <NumberBox id="popup-period" label="Show Again After" value={s.period_value} min={1} max={365} onChange={(v) => set("period_value", v)} />
              <FormField id="popup-period-unit" label="Unit">
                <select id="popup-period-unit" value={s.period_unit} onChange={(e) => set("period_unit", e.target.value as PopupSettings["period_unit"])} className="h-9 rounded-md border bg-background px-3 text-sm">
                  <option value="minutes">Minutes</option>
                  <option value="hours">Hours</option>
                  <option value="days">Days</option>
                </select>
              </FormField>
            </div>
          ) : null}
          <NumberBox id="popup-max" label="At Most This Many Times per Reader" hint="0: no limit." value={s.max_shows} min={0} max={100} onChange={(v) => set("max_shows", v)} />
          <Toggle id="popup-never" label="Offer “Don't Show This Again”" hint="A small link under the advert that stops it for that reader." checked={s.dont_show_again} onChange={(v) => set("dont_show_again", v)} />
          {usesBrowserStorage ? (
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">Remember It In</span>
              <Choices
                name="popup-storage"
                label="Remember It In"
                value={s.storage}
                options={[
                  { value: "local", label: "Browser Storage", hint: "Stays in the browser only. Recommended." },
                  { value: "cookie", label: "A Cookie", hint: "Also works where storage is blocked. Sent with each page request." },
                ]}
                onChange={(v) => set("storage", v)}
              />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{s.frequency === "session" ? "Remembered until the reader closes the site (this visit only)." : "Nothing is kept in the reader's browser."}</p>
          )}
        </Fold>

        {languages.map(({ code, name: languageName, title, htmlLang }) => (
          <Fold key={code} title={`${title} (Optional)`} disabled={busy || s.layout === "image"} summary={Object.values(translated[code] ?? {}).some((text) => text.trim()) ? "Added" : "Not added. Readers see the English."} error={hasError(errors, `translations.${code}`)}>
            <p className="panel-card-description">{s.layout === "image" ? "Picture-only popups have no words to translate." : `For readers who use the site in ${languageName}. Leave blank and they see the English.`}</p>
            {s.layout !== "image"
              ? (["title", "body", "button_label"] as const).map((key) => (
                  <FormField key={key} id={`popup-${key}-${code}`} label={{ title: "Title", body: "Message", button_label: "Button words" }[key]} error={errors[`translations.${code}.${key}`]}>
                    <Input
                      id={`popup-${key}-${code}`}
                      lang={htmlLang}
                      value={translated[code]?.[key] ?? ""}
                      placeholder={texts[key] || undefined}
                      onChange={(e) => setTranslated((all) => ({ ...all, [code]: { ...(all[code] ?? { title: "", body: "", button_label: "" }), [key]: e.target.value } }))}
                    />
                  </FormField>
                ))
              : null}
          </Fold>
        ))}
      </div>

      <aside className="flex flex-col gap-4 xl:sticky xl:top-4">
        <PopupPreview
          content={{ title: texts.title || null, body: texts.body || null, button_label: texts.button_label || null, image: pictureShown ? { large: pictureShown } : null, is_sponsored: sponsored }}
          settings={s}
          hasLink={action !== "none"}
        />
        <fieldset className="panel-card flex flex-col gap-4" disabled={busy}>
          <legend className="sr-only">Showing</legend>
          <Toggle id="popup-active" label="Switched On" hint="Off keeps it here without showing it." checked={active} onChange={setActive} />
          <FormField id="popup-starts" label="Starts (optional)" hint="Blank: shows straight away." error={errors.starts_at}>
            <Input id="popup-starts" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
          </FormField>
          <FormField id="popup-ends" label="Ends (optional)" hint="Blank: shows until you switch it off." error={errors.ends_at}>
            <Input id="popup-ends" type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
          </FormField>
        </fieldset>
        <Fold title="For a Paying Advertiser" disabled={busy} summary={sponsored || advertiser.length ? (advertiser[0]?.name ?? "Sponsored") : "Not an advert"} error={hasError(errors, "business_slug")}>
          <Toggle id="popup-sponsored" label="Sponsored" hint="For advertisers. Readers see a “Sponsored” label." checked={sponsored} onChange={setSponsored} />
          <FormField id="popup-advertiser" label="Advertiser (optional)" hint="The listed business this popup is for." error={errors.business_slug}>
            <BusinessPicker id="popup-advertiser" value={advertiser} onChange={setAdvertiser} max={1} disabled={busy} />
          </FormField>
          <NumberBox id="popup-priority" label="Priority" hint="Only one popup opens on a page: the highest number that fits." value={priority} min={0} max={1000} onChange={setPriority} />
        </Fold>
        <Button type="submit" disabled={busy} className="self-start">
          {busy ? <Loader2 className="animate-spin" /> : <Save />}
          {popup ? "Save Popup" : "Add Popup"}
        </Button>
      </aside>
    </form>
  );
}
