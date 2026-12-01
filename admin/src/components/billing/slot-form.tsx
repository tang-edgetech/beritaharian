"use client";

import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { formatMoney, senToInput, toSen } from "@/lib/billing";
import { notify } from "@/lib/notify";
import { SLOT_KINDS, SLOT_SCOPES } from "@/lib/sales";
import { TranslationFields, translationsFrom, translationsPayload } from "@/components/translation-fields";
import { ApiError, type AdminAdSlot, type AdSlotInput, type SlotKind, type SlotScope } from "@cendol/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";

const toSlug = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);

/** A group of radio cards, each with a plain explanation. */
function ChoiceCards<T extends string>({
  id,
  legend,
  value,
  options,
  onChange,
  error,
}: {
  id: string;
  legend: string;
  value: T;
  options: { value: T; label: string; hint: string }[];
  onChange: (value: T) => void;
  error?: string;
}): ReactNode {
  return (
    <fieldset id={id} className="choice-cards flex flex-col gap-2 sm:col-span-2">
      <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
      <div className="choice-cards-list grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label={legend}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <button
              key={option.value}
              id={`${id}-${option.value}`}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(option.value)}
              className={[
                "choice-card flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition-colors",
                selected ? "is-selected border-primary bg-primary/5 ring-2 ring-primary/30" : "hover:bg-muted",
              ].join(" ")}
            >
              <span className="choice-card-label text-sm font-medium">{option.label}</span>
              <span className="choice-card-hint text-xs text-muted-foreground">{option.hint}</span>
            </button>
          );
        })}
      </div>
      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

/** Add or edit a promotion slot: where sponsored cards or shout-outs can be booked, and for how much. */
export function SlotForm({ slot, onSaved }: { slot?: AdminAdSlot; onSaved: (slot: AdminAdSlot) => void }) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState({
    name: slot?.name ?? "",
    slug: slot?.slug ?? "",
    description: slot?.description ?? "",
    kind: (slot?.kind ?? "card") as SlotKind,
    scope: (slot?.scope ?? "none") as SlotScope,
    price_per_day: slot ? senToInput(slot.price_per_day_sen) : "",
    capacity: String(slot?.capacity ?? 3),
    min_days: String(slot?.min_days ?? 1),
    max_days: String(slot?.max_days ?? 30),
    is_active: slot?.is_active ?? true,
  });
  const [translated, setTranslated] = useState(() => translationsFrom(slot?.translations));
  const [slugTouched, setSlugTouched] = useState(Boolean(slot));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (changes: Partial<typeof values>) => setValues((v) => ({ ...v, ...changes }));

  const perDay = toSen(values.price_per_day);
  const minDays = Number(values.min_days) || 0;
  const maxDays = Number(values.max_days) || 0;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found: Record<string, string> = {};
    if (!values.name.trim()) found.name = "Please give the slot a name.";
    if (perDay <= 0) found.price_per_day = "Please set a price per day.";
    if (maxDays && minDays && maxDays < minDays) found.max_days = "The longest booking can't be shorter than the shortest.";
    if (Object.keys(found).length) {
      setErrors(found);
      return;
    }
    setBusy(true);
    setErrors({});
    const payload: AdSlotInput = {
      name: values.name.trim(),
      description: values.description.trim() || undefined,
      slug: slot ? undefined : values.slug || undefined,
      kind: values.kind,
      scope: values.scope,
      price_per_day: perDay / 100,
      capacity: Number(values.capacity),
      min_days: minDays,
      max_days: maxDays,
      is_active: values.is_active,
      translations: translationsPayload(translated),
    };
    try {
      const result = slot
        ? await api.put<{ message: string; data: AdminAdSlot }>(`admin/billing/slots/${slot.slug}`, payload)
        : await api.post<{ message: string; data: AdminAdSlot }>("admin/billing/slots", payload);
      notify.success(result.message);
      await queryClient.invalidateQueries({ queryKey: ["billing-slots"] });
      await queryClient.invalidateQueries({ queryKey: ["billing-slot", result.data.slug] });
      onSaved(result.data);
    } catch (error) {
      if (error instanceof ApiError) setErrors(Object.fromEntries(Object.entries(error.errors).map(([k, m]) => [k, m[0]])));
      notify.error(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form id="slot-form" className="slot-form flex max-w-3xl flex-col gap-6" onSubmit={submit} noValidate>
      <section className="slot-form-basics panel-card grid gap-5 sm:grid-cols-2">
        <FormField id="slot-name" label="Name" error={errors.name} hint="Owners see this when they book, e.g. “Home page card”.">
          <Input id="slot-name" value={values.name} maxLength={60} onChange={(e) => set({ name: e.target.value, ...(slugTouched ? {} : { slug: toSlug(e.target.value) }) })} />
        </FormField>
        <FormField
          id="slot-slug"
          label="Short code"
          error={errors.slug}
          hint={slot ? "The site uses this to find the slot. It can't be changed once the slot exists." : "The site uses this to find the slot. Small letters, numbers and _."}
        >
          <Input
            id="slot-slug"
            value={values.slug}
            disabled={Boolean(slot)}
            onChange={(e) => {
              setSlugTouched(true);
              set({ slug: toSlug(e.target.value) });
            }}
          />
        </FormField>
        <FormField id="slot-description" label="Description (optional)" error={errors.description} hint="Tells owners where the promotion shows." className="sm:col-span-2">
          <Textarea id="slot-description" rows={2} maxLength={300} value={values.description} onChange={(e) => set({ description: e.target.value })} />
        </FormField>
        <ChoiceCards id="slot-kind" legend="What shows" value={values.kind} options={SLOT_KINDS} onChange={(kind) => set({ kind })} error={errors.kind} />
        <ChoiceCards id="slot-scope" legend="Where it can be booked" value={values.scope} options={SLOT_SCOPES} onChange={(scope) => set({ scope })} error={errors.scope} />
      </section>

      <TranslationFields
        idPrefix="slot"
        value={translated}
        onChange={setTranslated}
        english={{ name: values.name, description: values.description }}
        errors={errors}
        descriptionMax={300}
      />

      <section className="slot-form-booking panel-card grid gap-5 sm:grid-cols-2" aria-labelledby="slot-booking-title">
        <div className="sm:col-span-2">
          <h2 id="slot-booking-title" className="panel-card-title">
            Price and booking rules
          </h2>
          <p className="panel-card-description">A new price applies to new bookings only. Bookings already made keep their price.</p>
        </div>
        <FormField
          id="slot-price"
          label="Price per day (RM)"
          error={errors.price_per_day}
          hint={perDay > 0 && minDays > 0 ? `The shortest booking costs ${formatMoney(perDay * minDays)} before any plan discount.` : undefined}
        >
          <Input id="slot-price" type="number" inputMode="decimal" min={0.01} step="0.01" value={values.price_per_day} onChange={(e) => set({ price_per_day: e.target.value })} />
        </FormField>
        <FormField
          id="slot-capacity"
          label="How many can show on the same day"
          error={errors.capacity}
          hint={values.scope === "none" ? "Bookings that can run on the same day. Owners can't book days that are full." : `Counted separately for each ${values.scope === "sector" ? "sector" : "area"}.`}
        >
          <Input id="slot-capacity" type="number" inputMode="numeric" min={1} max={50} step={1} value={values.capacity} onChange={(e) => set({ capacity: e.target.value })} />
        </FormField>
        <FormField id="slot-min-days" label="Shortest booking (days)" error={errors.min_days}>
          <Input id="slot-min-days" type="number" inputMode="numeric" min={1} max={365} step={1} value={values.min_days} onChange={(e) => set({ min_days: e.target.value })} />
        </FormField>
        <FormField id="slot-max-days" label="Longest booking (days)" error={errors.max_days}>
          <Input id="slot-max-days" type="number" inputMode="numeric" min={1} max={365} step={1} value={values.max_days} onChange={(e) => set({ max_days: e.target.value })} />
        </FormField>
        <div className="slot-active-switch flex items-start justify-between gap-4 rounded-lg border p-3 sm:col-span-2">
          <Label htmlFor="slot-active" className="flex flex-col items-start gap-0.5 font-normal">
            <span className="font-medium">Owners can book this slot</span>
            <span className="text-xs text-muted-foreground">Turn off to stop new bookings. Bookings already made still run.</span>
          </Label>
          <Switch id="slot-active" checked={values.is_active} onCheckedChange={(on) => set({ is_active: on })} />
        </div>
      </section>

      <div className="slot-form-actions flex justify-end">
        <Button type="submit" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : null}
          {slot ? "Save slot" : "Add slot"}
        </Button>
      </div>
    </form>
  );
}
