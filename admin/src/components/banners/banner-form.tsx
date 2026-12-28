"use client";

import { Fold, hasError } from "@/components/fold";
import { LeaveGuard } from "@/components/leave-guard";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { api } from "@/lib/api";
import { BANNER_ACTIONS, BANNER_LEVELS, ruleFor } from "@/lib/banners";
import { BusinessPicker, type PickedBusiness } from "@/components/news/business-picker";
import { useEnabledLanguages } from "@/lib/languages";
import { notify } from "@/lib/notify";
import { ApiError, type AdminBanner, type BannerAction, type BannerLevel, type TranslatedLocale } from "@cendol/api-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Loader2, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type ChangeEvent, type FormEvent } from "react";

type Texts = { title: string; subtitle: string; button_label: string };

/** "2026-12-07T09:00" for a datetime-local box, in the browser's time. */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const VALUE_LABEL: Record<BannerAction, string> = {
  link: "Page or web address",
  new_tab: "Web address",
  whatsapp: "WhatsApp number",
  email: "E-mail address",
  none: "",
};

const VALUE_PLACEHOLDER: Record<BannerAction, string> = {
  link: "/business or https://…",
  new_tab: "https://example.com/promo",
  whatsapp: "012-345 6789",
  email: "sales@example.com",
  none: "",
};

/** Add or edit a home page banner: its level (where it shows), picture, words, what a tap does, the advertiser, and when it shows. */
export function BannerForm({ banner, startPinned = false }: { banner?: AdminBanner; startPinned?: boolean }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const languages = useEnabledLanguages();
  const fileId = useId();
  const [texts, setTexts] = useState<Texts>({ title: banner?.title ?? "", subtitle: banner?.subtitle ?? "", button_label: banner?.button_label ?? "" });
  const [translated, setTranslated] = useState<Partial<Record<TranslatedLocale, Texts>>>(() =>
    Object.fromEntries(
      languages.map(({ code }) => [
        code,
        { title: banner?.translations?.[code]?.title ?? "", subtitle: banner?.translations?.[code]?.subtitle ?? "", button_label: banner?.translations?.[code]?.button_label ?? "" },
      ]),
    ),
  );
  const [level, setLevel] = useState<BannerLevel>(banner?.level ?? "premium");
  // "" = home page; a section slug pins it to the top of that news section
  const [section, setSection] = useState<string>(banner?.section ?? "");
  const [pinned, setPinned] = useState<boolean>(banner ? Boolean(banner.section) : startPinned);
  const sections = useQuery({
    queryKey: ["public-categories"],
    queryFn: () => api.get<{ data: { slug: string; name: string }[] }>("public/categories").then((r) => r.data),
    staleTime: 60_000,
  });
  const [advertiser, setAdvertiser] = useState<PickedBusiness[]>(banner?.business ? [{ slug: banner.business.slug, name: banner.business.name }] : []);
  const [size, setSize] = useState<[number, number] | null>(null);
  const [action, setAction] = useState<BannerAction>(banner?.action_type ?? "link");
  const [value, setValue] = useState(banner?.action_value ?? "");
  const [message, setMessage] = useState(banner?.action_message ?? "");
  const [sponsored, setSponsored] = useState(banner?.is_sponsored ?? false);
  const [active, setActive] = useState(banner?.is_active ?? true);
  const [startsAt, setStartsAt] = useState(toLocalInput(banner?.starts_at ?? null));
  const [endsAt, setEndsAt] = useState(toLocalInput(banner?.ends_at ?? null));
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(banner?.image?.large ?? banner?.image?.card ?? null);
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
      const rule = ruleFor(level, pinned ? section || "pinned" : null);
      if (img.naturalWidth < rule.min[0] || img.naturalHeight < rule.min[1]) {
        setErrors((e) => ({ ...e, image: `This picture is ${img.naturalWidth} × ${img.naturalHeight}. A ${rule.label} banner needs at least ${rule.min[0]} × ${rule.min[1]} (${rule.best} looks best).` }));
        URL.revokeObjectURL(url);
        return;
      }
      setSize([img.naturalWidth, img.naturalHeight]);
      setErrors((e) => ({ ...e, image: "" }));
      setImage(file);
      setPreview(url);
    };
    img.src = url;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const local: Record<string, string> = {};
    if (!texts.title.trim()) local.title = "Please add a title.";
    if (!banner && !image) local.image = "Please add a picture for the banner.";
    if (action !== "none" && !value.trim()) local.action_value = "Add where the banner should go.";
    const rule = ruleFor(level, pinned ? section || "pinned" : null);
    if (pinned && !section) local.section = "Choose the news section to pin it to.";
    if (size && (size[0] < rule.min[0] || size[1] < rule.min[1])) local.image = `This picture is too small for a ${rule.label} banner. Use one at least ${rule.min[0]} × ${rule.min[1]}.`;
    setErrors(local);
    if (Object.keys(local).length) return;

    const fields: Record<string, string | boolean | Blob | null> = {
      level,
      section: pinned ? section : "",
      business_slug: advertiser[0]?.slug ?? "",
      title: texts.title.trim(),
      subtitle: texts.subtitle.trim(),
      button_label: texts.button_label.trim(),
      action_type: action,
      action_value: action === "none" ? "" : value.trim(),
      action_message: message.trim(),
      is_sponsored: sponsored,
      is_active: active,
      // empty clears the date
      starts_at: startsAt ? new Date(startsAt).toISOString() : "",
      ends_at: endsAt ? new Date(endsAt).toISOString() : "",
      image,
    };
    for (const [code, t] of Object.entries(translated)) {
      for (const [key, text] of Object.entries(t ?? {})) fields[`translations[${code}][${key}]`] = text.trim();
    }

    setBusy(true);
    try {
      const result = await api.upload<{ message: string; data: AdminBanner }>(banner ? `admin/banners/${banner.id}` : "admin/banners", fields);
      notify.success(result.message);
      await queryClient.invalidateQueries({ queryKey: ["listing"] });
      queryClient.setQueryData(["banner", result.data.id], result.data);
      router.push("/banners");
    } catch (error) {
      if (error instanceof ApiError) setErrors(Object.fromEntries(Object.entries(error.errors).map(([k, m]) => [k, m[0]])));
      notify.error(error);
      setBusy(false);
    }
  }

  const chosen = BANNER_ACTIONS.find((a) => a.value === action);
  const rule = ruleFor(level, pinned ? section || "pinned" : null);

  return (
    <form onSubmit={submit} noValidate className="banner-form grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <LeaveGuard />
      <div className="flex flex-col gap-4">
        <fieldset className="panel-card flex flex-col gap-5" disabled={busy}>
          <legend className="sr-only">Picture and words</legend>
          <div className="flex flex-col gap-2">
            <h2 className="panel-card-title">Where It Shows</h2>
            <div className="banner-placement grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Where It Shows">
              {[
                { value: false, label: "Home Page", hint: "In the slider, the card strip or the Promotions tiles." },
                { value: true, label: "Pinned on a News Section", hint: "At the top of one section, e.g. Events, for its dates." },
              ].map((o) => (
                <label key={o.label} className={`flex cursor-pointer flex-col gap-0.5 rounded-lg border p-3 text-sm ${pinned === o.value ? "border-primary bg-primary/5" : ""}`}>
                  <input type="radio" name="banner-placement" checked={pinned === o.value} onChange={() => setPinned(o.value)} className="sr-only" />
                  <span className="font-medium">{o.label}</span>
                  <span className="text-xs text-muted-foreground">{o.hint}</span>
                </label>
              ))}
            </div>
          </div>
          {pinned ? (
            <FormField id="banner-section" label="News Section" hint="Shows above that section's stories while it is switched on and inside its dates. Up to 3 at once." error={errors.section}>
              <select
                id="banner-section"
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="">Choose a section…</option>
                {(sections.data ?? []).map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </FormField>
          ) : (
          <div className="flex flex-col gap-2">
            <h2 className="panel-card-title">Home Page Level</h2>
            <div className="banner-levels grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Home Page Level">
              {BANNER_LEVELS.map((l) => (
                <label key={l.value} className={`flex cursor-pointer flex-col gap-0.5 rounded-lg border p-3 text-sm ${level === l.value ? "border-primary bg-primary/5" : ""}`}>
                  <input type="radio" name="banner-level" value={l.value} checked={level === l.value} onChange={() => setLevel(l.value)} className="sr-only" />
                  <span className="font-medium">{l.label}</span>
                  <span className="text-xs text-muted-foreground">{l.hint}</span>
                </label>
              ))}
            </div>
          </div>
          )}
          <FormField id={fileId} label="Picture" hint={`JPG, PNG or WebP, up to 8 MB. At least ${rule.min[0]} × ${rule.min[1]}; ${rule.best} looks best. Keep words in the picture to a minimum; phones crop the edges.`} error={errors.image}>
            <label htmlFor={fileId} className={`banner-image-pick group relative flex ${rule.aspect} w-full cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-dashed bg-muted`}>
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="" className="size-full object-cover" />
              ) : (
                <span className="flex flex-col items-center gap-1 text-sm text-muted-foreground">
                  <ImagePlus className="size-6" aria-hidden />
                  Choose a picture
                </span>
              )}
              {preview ? <span className="absolute right-2 bottom-2 rounded-md bg-background/90 px-2 py-1 text-xs font-medium opacity-0 group-hover:opacity-100">Change Picture</span> : null}
              <input id={fileId} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={pick} />
            </label>
          </FormField>
          <FormField id="banner-title" label="Title" hint={`${texts.title.length}/90`} error={errors.title}>
            <Input id="banner-title" value={texts.title} maxLength={90} onChange={(e) => setTexts({ ...texts, title: e.target.value })} placeholder="e.g. Durian season is here" />
          </FormField>
          <FormField id="banner-subtitle" label="Line Under the Title (optional)" hint={`${texts.subtitle.length}/160`} error={errors.subtitle}>
            <Input id="banner-subtitle" value={texts.subtitle} maxLength={160} onChange={(e) => setTexts({ ...texts, subtitle: e.target.value })} />
          </FormField>
          <FormField id="banner-button" label="Button Words (optional)" hint="Leave blank for a sensible default, e.g. “Chat on WhatsApp”." error={errors.button_label}>
            <Input id="banner-button" value={texts.button_label} maxLength={30} onChange={(e) => setTexts({ ...texts, button_label: e.target.value })} placeholder="Find out more" />
          </FormField>
        </fieldset>

        <fieldset className="panel-card flex flex-col gap-4" disabled={busy}>
          <legend className="sr-only">On tap</legend>
          <div>
            <h2 className="panel-card-title">When Readers Tap It</h2>
            <p className="panel-card-description">{chosen?.hint}</p>
          </div>
          <div className="banner-actions grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="When Readers Tap It">
            {BANNER_ACTIONS.map((a) => (
              <label key={a.value} className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm ${action === a.value ? "border-primary bg-primary/5 font-medium" : ""}`}>
                <input type="radio" name="banner-action" value={a.value} checked={action === a.value} onChange={() => setAction(a.value)} className="sr-only" />
                <a.icon className="size-4 shrink-0" aria-hidden />
                {a.label}
              </label>
            ))}
          </div>
          {action !== "none" ? (
            <FormField id="banner-value" label={VALUE_LABEL[action]} error={errors.action_value}>
              <Input id="banner-value" value={value} onChange={(e) => setValue(e.target.value)} placeholder={VALUE_PLACEHOLDER[action]} inputMode={action === "whatsapp" ? "tel" : action === "email" ? "email" : "url"} />
            </FormField>
          ) : null}
          {action === "whatsapp" || action === "email" ? (
            <FormField id="banner-message" label={action === "whatsapp" ? "Greeting typed in for them (optional)" : "E-mail subject (optional)"} error={errors.action_message}>
              <Input id="banner-message" value={message} maxLength={300} onChange={(e) => setMessage(e.target.value)} placeholder={action === "whatsapp" ? "Hi, I saw your banner on Cendol Satay" : "Enquiry from Cendol Satay"} />
            </FormField>
          ) : null}
        </fieldset>

        {languages.map(({ code, name, title, htmlLang }) => (
          <Fold key={code} title={`${title} (Optional)`} disabled={busy} summary={Object.values(translated[code] ?? {}).some((text) => text.trim()) ? "Added" : "Not added. Readers see the English."} error={hasError(errors, `translations.${code}`)}>
            <p className="panel-card-description">For readers who use the site in {name}. Leave blank and they see the English.</p>
            {(["title", "subtitle", "button_label"] as const).map((key) => (
              <FormField key={key} id={`banner-${key}-${code}`} label={{ title: "Title", subtitle: "Line under the title", button_label: "Button words" }[key]} error={errors[`translations.${code}.${key}`]}>
                <Input
                  id={`banner-${key}-${code}`}
                  lang={htmlLang}
                  value={translated[code]?.[key] ?? ""}
                  placeholder={texts[key] || undefined}
                  onChange={(e) => setTranslated((all) => ({ ...all, [code]: { ...(all[code] ?? { title: "", subtitle: "", button_label: "" }), [key]: e.target.value } }))}
                />
              </FormField>
            ))}
          </Fold>
        ))}
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-4">
        <fieldset className="panel-card flex flex-col gap-4" disabled={busy}>
          <legend className="sr-only">Showing</legend>
          <div className="flex items-start justify-between gap-4">
            <Label htmlFor="banner-active" className="flex flex-col items-start gap-0.5 font-normal">
              <span className="font-medium">Switched On</span>
              <span className="text-xs text-muted-foreground">Off keeps it here without showing it.</span>
            </Label>
            <Switch id="banner-active" checked={active} onCheckedChange={setActive} />
          </div>
          <FormField id="banner-starts" label="Starts (optional)" hint="Blank: shows straight away." error={errors.starts_at}>
            <Input id="banner-starts" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
          </FormField>
          <FormField id="banner-ends" label="Ends (optional)" hint="Blank: shows until you switch it off." error={errors.ends_at}>
            <Input id="banner-ends" type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
          </FormField>
        </fieldset>
        <Fold title="For a Paying Advertiser" disabled={busy} summary={sponsored || advertiser.length ? (advertiser[0]?.name ?? "Sponsored") : "Not an advert"} error={hasError(errors, "business_slug")}>
          <div className="flex items-start justify-between gap-4">
            <Label htmlFor="banner-sponsored" className="flex flex-col items-start gap-0.5 font-normal">
              <span className="font-medium">Sponsored</span>
              <span className="text-xs text-muted-foreground">For advertisers and partners. Readers see a “Sponsored” label.</span>
            </Label>
            <Switch id="banner-sponsored" checked={sponsored} onCheckedChange={setSponsored} />
          </div>
          <FormField id="banner-advertiser" label="Advertiser (optional)" hint="The listed business this banner is for. Ready for paid levels." error={errors.business_slug}>
            <BusinessPicker id="banner-advertiser" value={advertiser} onChange={setAdvertiser} max={1} disabled={busy} />
          </FormField>
        </Fold>
        <Button type="submit" disabled={busy} className="self-start">
          {busy ? <Loader2 className="animate-spin" /> : <Save />}
          {banner ? "Save Banner" : "Add Banner"}
        </Button>
      </aside>
    </form>
  );
}
