"use client";

import { Fold, hasError } from "@/components/fold";
import { LeaveGuard } from "@/components/leave-guard";
import { FormField } from "@/components/form-field";
import { BusinessPicker, type PickedBusiness } from "@/components/news/business-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { api } from "@/lib/api";
import { BANNER_ACTIONS } from "@/lib/banners";
import { useEnabledLanguages } from "@/lib/languages";
import { MARQUEE_KINDS } from "@/lib/marquee";
import { notify } from "@/lib/notify";
import { ApiError, type AdminMarqueeItem, type BannerAction, type MarqueeKind, type TranslatedLocale } from "@cendol/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

const MAX = 140;

/** "2026-12-07T09:00" for a datetime-local box, in the browser's time. */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const VALUE_LABEL: Record<BannerAction, string> = { link: "Page or web address", new_tab: "Web address", whatsapp: "WhatsApp number", email: "E-mail address", none: "" };
const VALUE_PLACEHOLDER: Record<BannerAction, string> = { link: "/alerts or https://…", new_tab: "https://example.com/deal", whatsapp: "012-345 6789", email: "sales@example.com", none: "" };

/** Add or edit a marquee line: what kind it is, the words, what a tap does, the advertiser, and when it runs. */
export function MarqueeForm({ item }: { item?: AdminMarqueeItem }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const languages = useEnabledLanguages();
  const [kind, setKind] = useState<MarqueeKind>(item?.kind ?? "hot_deal");
  const [text, setText] = useState(item?.text ?? "");
  const [translated, setTranslated] = useState<Partial<Record<TranslatedLocale, string>>>(() =>
    Object.fromEntries(languages.map(({ code }) => [code, item?.translations?.[code]?.text ?? ""])),
  );
  const [action, setAction] = useState<BannerAction>(item?.action_type ?? "none");
  const [value, setValue] = useState(item?.action_value ?? "");
  const [message, setMessage] = useState(item?.action_message ?? "");
  const [advertiser, setAdvertiser] = useState<PickedBusiness[]>(item?.business ? [{ slug: item.business.slug, name: item.business.name }] : []);
  const [sponsored, setSponsored] = useState(item?.is_sponsored ?? false);
  const [active, setActive] = useState(item?.is_active ?? true);
  const [startsAt, setStartsAt] = useState(toLocalInput(item?.starts_at ?? null));
  const [endsAt, setEndsAt] = useState(toLocalInput(item?.ends_at ?? null));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const local: Record<string, string> = {};
    if (!text.trim()) local.text = "Write the line to show.";
    if (action !== "none" && !value.trim()) local.action_value = "Add where a tap should go.";
    setErrors(local);
    if (Object.keys(local).length) return;

    const body = {
      kind,
      text: text.trim(),
      action_type: action,
      action_value: action === "none" ? null : value.trim(),
      action_message: message.trim() || null,
      business_slug: advertiser[0]?.slug ?? null,
      is_sponsored: sponsored,
      is_active: active,
      starts_at: startsAt ? new Date(startsAt).toISOString() : null,
      ends_at: endsAt ? new Date(endsAt).toISOString() : null,
      translations: Object.fromEntries(Object.entries(translated).map(([code, t]) => [code, { text: (t ?? "").trim() }])),
    };

    setBusy(true);
    try {
      const result = item
        ? await api.put<{ message: string; data: AdminMarqueeItem }>(`admin/marquee/${item.id}`, body)
        : await api.post<{ message: string; data: AdminMarqueeItem }>("admin/marquee", body);
      notify.success(result.message);
      await queryClient.invalidateQueries({ queryKey: ["listing", "marquee"] });
      queryClient.setQueryData(["marquee-item", result.data.id], result.data);
      router.push("/marquee");
    } catch (error) {
      if (error instanceof ApiError) setErrors(Object.fromEntries(Object.entries(error.errors).map(([k, m]) => [k, m[0]])));
      notify.error(error);
      setBusy(false);
    }
  }

  const chosenKind = MARQUEE_KINDS.find((k) => k.value === kind);
  const chosenAction = BANNER_ACTIONS.find((a) => a.value === action);

  return (
    <form onSubmit={submit} noValidate className="marquee-form grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <LeaveGuard />
      <div className="flex flex-col gap-4">
        <fieldset className="panel-card flex flex-col gap-5" disabled={busy}>
          <legend className="sr-only">Kind and words</legend>
          <div className="flex flex-col gap-2">
            <h2 className="panel-card-title">Kind</h2>
            <div className="marquee-kinds grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Kind">
              {MARQUEE_KINDS.map((k) => (
                <label key={k.value} className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm ${kind === k.value ? "border-primary bg-primary/5 font-medium" : ""}`}>
                  <input type="radio" name="marquee-kind" value={k.value} checked={kind === k.value} onChange={() => setKind(k.value)} className="sr-only" />
                  <k.icon className="size-4 shrink-0" aria-hidden />
                  {k.label}
                </label>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{chosenKind?.hint}</p>
          </div>
          <FormField id="marquee-text" label="Line" hint={`${text.length}/${MAX}. One short sentence reads best as it runs past.`} error={errors.text}>
            <Input id="marquee-text" value={text} maxLength={MAX} onChange={(e) => setText(e.target.value)} placeholder="e.g. Cendol RM2 at Jonker Walk this weekend only" />
          </FormField>
        </fieldset>

        <fieldset className="panel-card flex flex-col gap-4" disabled={busy}>
          <legend className="sr-only">On tap</legend>
          <div>
            <h2 className="panel-card-title">When Readers Tap It</h2>
            <p className="panel-card-description">{action === "none" ? "Nothing happens on tap." : chosenAction?.hint}</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="When Readers Tap It">
            {BANNER_ACTIONS.map((a) => (
              <label key={a.value} className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm ${action === a.value ? "border-primary bg-primary/5 font-medium" : ""}`}>
                <input type="radio" name="marquee-action" value={a.value} checked={action === a.value} onChange={() => setAction(a.value)} className="sr-only" />
                <a.icon className="size-4 shrink-0" aria-hidden />
                {a.value === "none" ? "Text only" : a.label}
              </label>
            ))}
          </div>
          {action !== "none" ? (
            <FormField id="marquee-value" label={VALUE_LABEL[action]} error={errors.action_value}>
              <Input id="marquee-value" value={value} onChange={(e) => setValue(e.target.value)} placeholder={VALUE_PLACEHOLDER[action]} inputMode={action === "whatsapp" ? "tel" : action === "email" ? "email" : "url"} />
            </FormField>
          ) : null}
          {action === "whatsapp" || action === "email" ? (
            <FormField id="marquee-message" label={action === "whatsapp" ? "Greeting typed in for them (optional)" : "E-mail subject (optional)"} error={errors.action_message}>
              <Input id="marquee-message" value={message} maxLength={300} onChange={(e) => setMessage(e.target.value)} />
            </FormField>
          ) : null}
        </fieldset>

        {languages.map(({ code, name, title, htmlLang }) => (
          <Fold key={code} title={`${title} (Optional)`} disabled={busy} summary={translated[code]?.trim() ? "Added" : "Not added. Readers see the English."} error={hasError(errors, `translations.${code}`)}>
            <p className="panel-card-description">For readers who use the site in {name}. Leave blank and they see the English.</p>
            <FormField id={`marquee-text-${code}`} label="Line" error={errors[`translations.${code}.text`]}>
              <Input
                id={`marquee-text-${code}`}
                lang={htmlLang}
                maxLength={MAX}
                value={translated[code] ?? ""}
                placeholder={text || undefined}
                onChange={(e) => setTranslated((all) => ({ ...all, [code]: e.target.value }))}
              />
            </FormField>
          </Fold>
        ))}
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-4">
        <fieldset className="panel-card flex flex-col gap-4" disabled={busy}>
          <legend className="sr-only">Running</legend>
          <div className="flex items-start justify-between gap-4">
            <Label htmlFor="marquee-active" className="flex flex-col items-start gap-0.5 font-normal">
              <span className="font-medium">Switched On</span>
              <span className="text-xs text-muted-foreground">Off keeps it here without running it.</span>
            </Label>
            <Switch id="marquee-active" checked={active} onCheckedChange={setActive} />
          </div>
          <FormField id="marquee-starts" label="Starts (optional)" hint="Blank: runs straight away." error={errors.starts_at}>
            <Input id="marquee-starts" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
          </FormField>
          <FormField id="marquee-ends" label="Ends (optional)" hint={kind === "limited_offer" ? "Set when the offer ends; it stops by itself." : "Blank: runs until you switch it off."} error={errors.ends_at}>
            <Input id="marquee-ends" type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
          </FormField>
        </fieldset>
        <Fold title="For a Paying Advertiser" disabled={busy} summary={sponsored || advertiser.length ? (advertiser[0]?.name ?? "Sponsored") : "Not an advert"} error={hasError(errors, "business_slug")}>
          <div className="flex items-start justify-between gap-4">
            <Label htmlFor="marquee-sponsored" className="flex flex-col items-start gap-0.5 font-normal">
              <span className="font-medium">Sponsored</span>
              <span className="text-xs text-muted-foreground">For advertisers. Readers see “Sponsored” after the line.</span>
            </Label>
            <Switch id="marquee-sponsored" checked={sponsored} onCheckedChange={setSponsored} />
          </div>
          <FormField id="marquee-advertiser" label="Advertiser (optional)" hint="The listed business this line is for." error={errors.business_slug}>
            <BusinessPicker id="marquee-advertiser" value={advertiser} onChange={setAdvertiser} max={1} disabled={busy} />
          </FormField>
        </Fold>
        <Button type="submit" disabled={busy} className="self-start">
          {busy ? <Loader2 className="animate-spin" /> : <Save />}
          {item ? "Save Line" : "Add Line"}
        </Button>
      </aside>
    </form>
  );
}
