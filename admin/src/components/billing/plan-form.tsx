"use client";

import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { senToInput, toSen } from "@/lib/billing";
import { notify } from "@/lib/notify";
import { INTERVAL_LABEL } from "@/lib/sales";
import { TranslationFields, translationsFrom, translationsPayload } from "@/components/translation-fields";
import { ApiError, type AdminPlan, type PlanFeatureField, type PlanFeatures, type PlanInput, type PlanInterval } from "@cendol/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";

const toSlug = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

/** Plain help for each perk the API lists. Unknown perks show without help. */
const PERK_HINTS: Partial<Record<keyof PlanFeatures, string>> = {
  max_photos: "How many photos the owner can show on the listing.",
  badge: "A small “Supporting business” badge on the listing and map pin.",
  stats: "The owner sees how many people viewed the listing and tapped a contact button.",
  slot_discount_percent: "Taken off the price of every promotion booking. 0 for none.",
  website: "The owner can build a website from our templates, hosted at /site/their-name.",
  site_all_templates: "Off: only the starter templates. On: every template.",
  site_sections: "How many sections the website can show, e.g. 5 for a simple one-page site.",
  site_pages: "1 puts everything on one page. More lets the owner split sections into pages such as Menu or Gallery.",
  featured_tier: "0 for none. 1 to 3 shows the business in the labelled Featured strip; higher tiers come first.",
};

interface PlanFormProps {
  plan?: AdminPlan;
  fields: PlanFeatureField[];
  onSaved: (plan: AdminPlan) => void;
}

/** Add or edit a listing plan. The perk inputs are drawn from the API's feature list. */
export function PlanForm({ plan, fields, onSaved }: PlanFormProps) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState({
    name: plan?.name ?? "",
    slug: plan?.slug ?? "",
    description: plan?.description ?? "",
    price: plan ? senToInput(plan.price_sen) : "0.00",
    interval: (plan?.interval ?? "month") as PlanInterval,
    is_active: plan?.is_active ?? true,
    is_default: plan?.is_default ?? false,
  });
  const [features, setFeatures] = useState<Partial<PlanFeatures>>(() => ({ ...(plan?.features ?? { max_photos: 5, badge: false, stats: false, slot_discount_percent: 0, website: false, site_all_templates: false, site_sections: 0, site_pages: 1, featured_tier: 0 }) }));
  const [translated, setTranslated] = useState(() => translationsFrom(plan?.translations));
  const [slugTouched, setSlugTouched] = useState(Boolean(plan));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const isFree = toSen(values.price) === 0;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found: Record<string, string> = {};
    if (!values.name.trim()) found.name = "Please give the plan a name.";
    if (values.is_default && !isFree) found.is_default = "The starting plan must be free. Set the price to 0 first.";
    if (Object.keys(found).length) {
      setErrors(found);
      return;
    }
    setBusy(true);
    setErrors({});
    const payload: PlanInput = {
      name: values.name.trim(),
      description: values.description.trim() || undefined,
      slug: plan ? undefined : values.slug || undefined,
      price: toSen(values.price) / 100,
      interval: values.interval,
      features,
      is_active: values.is_active,
      is_default: values.is_default,
      translations: translationsPayload(translated),
    };
    try {
      const result = plan
        ? await api.put<{ message: string; data: AdminPlan }>(`admin/billing/plans/${plan.slug}`, payload)
        : await api.post<{ message: string; data: AdminPlan }>("admin/billing/plans", payload);
      notify.success(result.message);
      await queryClient.invalidateQueries({ queryKey: ["billing-plans"] });
      await queryClient.invalidateQueries({ queryKey: ["billing-plan", result.data.slug] });
      onSaved(result.data);
    } catch (error) {
      if (error instanceof ApiError) setErrors(Object.fromEntries(Object.entries(error.errors).map(([k, m]) => [k, m[0]])));
      notify.error(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form id="plan-form" className="plan-form flex flex-col gap-6" onSubmit={submit} noValidate>
      <section className="plan-form-basics panel-card grid gap-5 sm:grid-cols-2">
        <FormField id="plan-name" label="Name" error={errors.name}>
          <Input
            id="plan-name"
            value={values.name}
            maxLength={60}
            onChange={(e) => setValues((v) => ({ ...v, name: e.target.value, slug: slugTouched ? v.slug : toSlug(e.target.value) }))}
          />
        </FormField>
        <FormField
          id="plan-slug"
          label="Short Code"
          error={errors.slug}
          hint={plan ? "Used in links and reports. It can't be changed once the plan exists." : "Used in links and reports. Letters, numbers and dashes."}
        >
          <Input
            id="plan-slug"
            value={values.slug}
            disabled={Boolean(plan)}
            onChange={(e) => {
              setSlugTouched(true);
              setValues((v) => ({ ...v, slug: toSlug(e.target.value) }));
            }}
          />
        </FormField>
        <FormField id="plan-description" label="Description (Optional)" error={errors.description} hint="Shown to owners when they compare plans." className="sm:col-span-2">
          <Textarea id="plan-description" rows={2} maxLength={300} value={values.description} onChange={(e) => setValues((v) => ({ ...v, description: e.target.value }))} />
        </FormField>
        <FormField
          id="plan-price"
          label="Price (RM)"
          error={errors.price}
          hint={plan && plan.live_count ? `A new price applies to new orders and to the next renewal of the ${plan.live_count} listing(s) on this plan.` : "0 makes it a free plan."}
        >
          <Input id="plan-price" type="number" inputMode="decimal" min={0} step="0.01" value={values.price} onChange={(e) => setValues((v) => ({ ...v, price: e.target.value }))} />
        </FormField>
        <FormField id="plan-interval" label="Billed" error={errors.interval}>
          <Select value={values.interval} onValueChange={(v) => setValues((s) => ({ ...s, interval: v as PlanInterval }))}>
            <SelectTrigger id="plan-interval" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(INTERVAL_LABEL) as PlanInterval[]).map((key) => (
                <SelectItem key={key} value={key}>
                  {INTERVAL_LABEL[key].long}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
      </section>

      <TranslationFields
        idPrefix="plan"
        value={translated}
        onChange={setTranslated}
        english={{ name: values.name, description: values.description }}
        errors={errors}
        descriptionMax={300}
      />

      <section className="plan-form-perks panel-card flex flex-col gap-4" aria-labelledby="plan-perks-title">
        <div>
          <h2 id="plan-perks-title" className="panel-card-title">
            What the Plan Includes
          </h2>
          <p className="panel-card-description">Listings get these perks while the plan is running.</p>
        </div>
        <div className="plan-perk-list grid gap-4 sm:grid-cols-2">
          {fields.map((field) =>
            field.type === "boolean" ? (
              <div key={field.key} className="plan-perk is-switch flex items-start justify-between gap-4 rounded-lg border p-3">
                <Label htmlFor={`plan-perk-${field.key}`} className="flex flex-col items-start gap-0.5 font-normal">
                  <span className="font-medium">{field.label}</span>
                  {PERK_HINTS[field.key] ? <span className="text-xs text-muted-foreground">{PERK_HINTS[field.key]}</span> : null}
                </Label>
                <Switch id={`plan-perk-${field.key}`} checked={Boolean(features[field.key])} onCheckedChange={(on) => setFeatures((f) => ({ ...f, [field.key]: on }))} />
              </div>
            ) : (
              <FormField key={field.key} id={`plan-perk-${field.key}`} label={field.label} error={errors[`features.${field.key}`]} hint={PERK_HINTS[field.key]} className="plan-perk is-number">
                <Input
                  id={`plan-perk-${field.key}`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  value={String(features[field.key] ?? "")}
                  onChange={(e) => setFeatures((f) => ({ ...f, [field.key]: e.target.value === "" ? undefined : Number(e.target.value) }))}
                />
              </FormField>
            ),
          )}
        </div>
      </section>

      <section className="plan-form-switches panel-card flex flex-col gap-3">
        <div className="plan-active-switch flex items-start justify-between gap-4 rounded-lg border p-3">
          <Label htmlFor="plan-active" className="flex flex-col items-start gap-0.5 font-normal">
            <span className="font-medium">Owners Can Order This Plan</span>
            <span className="text-xs text-muted-foreground">Turn off to stop new orders. Listings already on it keep it until it ends.</span>
          </Label>
          <Switch id="plan-active" checked={values.is_active} onCheckedChange={(on) => setValues((v) => ({ ...v, is_active: on }))} />
        </div>
        <div className="plan-default-switch flex flex-col gap-1.5 rounded-lg border p-3">
          <div className="flex items-start justify-between gap-4">
            <Label htmlFor="plan-default" className="flex flex-col items-start gap-0.5 font-normal">
              <span className="font-medium">Starting Plan</span>
              <span className="text-xs text-muted-foreground">
                The free plan every listing is on until the owner orders another, and goes back to when a paid plan ends. Only one plan can be the starting plan, and it must be free.
              </span>
            </Label>
            <Switch
              id="plan-default"
              checked={values.is_default}
              disabled={plan?.is_default}
              onCheckedChange={(on) => {
                setValues((v) => ({ ...v, is_default: on }));
                setErrors((e) => ({ ...e, is_default: "" }));
              }}
            />
          </div>
          {plan?.is_default ? <p className="field-hint">To change the starting plan, turn this on for another free plan.</p> : null}
          {errors.is_default ? (
            <p className="field-error" role="alert">
              {errors.is_default}
            </p>
          ) : null}
        </div>
      </section>

      <div className="plan-form-actions flex justify-end">
        <Button type="submit" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : null}
          {plan ? "Save Plan" : "Add Plan"}
        </Button>
      </div>
    </form>
  );
}
