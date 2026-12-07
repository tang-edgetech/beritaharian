"use client";

import { ConfirmDialog } from "@/components/site/confirm-dialog";
import { useT, useTitleCase } from "@/i18n/client";
import { useState } from "react";
import type { OwnerSitePage, SiteButton, SiteLocale, SiteSectionData, SiteSectionKey, SiteText } from "@cendol/api-client";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { BUTTON_LABELS, CONTACT_LABELS, inputClass, PhotoPicker, SECTION_LABELS, TextBox } from "./site-bits";

type Item = NonNullable<SiteSectionData["items"]>[number];

/** The form for one section. Sections filled from the listing only have a heading to set. */
export function SectionFields({
  placeId,
  sectionKey,
  index,
  data,
  locale,
  page,
  errors,
  onChange,
}: {
  placeId: string;
  sectionKey: SiteSectionKey;
  index: number;
  data: SiteSectionData;
  locale: SiteLocale;
  page: OwnerSitePage;
  errors: Record<string, string>;
  onChange: (next: SiteSectionData) => void;
}) {
  const t = useT();
  const tc = useTitleCase();
  const limits = page.schema.sections.find((s) => s.key === sectionKey)?.text ?? {};
  const path = `sections.${index}.data`;
  const err = (field: string) => errors[`${path}.${field}.en`] ?? errors[`${path}.${field}.${locale}`] ?? errors[`${path}.${field}`];
  const id = (field: string) => `site-${sectionKey}-${field}`;
  const set = (patch: Partial<SiteSectionData>) => onChange({ ...data, ...patch });
  const text = (field: keyof SiteSectionData, label: string, opts: { multiline?: boolean; required?: boolean } = {}) => (
    <TextBox
      id={id(field)}
      label={label}
      value={data[field] as SiteText | undefined}
      locale={locale}
      max={limits[field] ?? 200}
      multiline={opts.multiline}
      required={opts.required}
      error={err(field)}
      onChange={(v) => set({ [field]: v })}
    />
  );
  const heading = text("heading", tc(t("Heading")));
  const fromListing = (note: string) => <p className="rounded-xl bg-santan-100 px-3 py-2 text-sm dark:bg-santan-900">{note}</p>;

  switch (sectionKey) {
    case "hero":
      return (
        <div className="flex flex-col gap-4">
          {text("tagline", tc(t("Short line under your name")))}
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            {tc(t("Main button"))}
            <select value={data.button ?? ""} onChange={(e) => set({ button: (e.target.value || undefined) as SiteButton | undefined })} className={`${inputClass} h-11`}>
              <option value="">{t("No button")}</option>
              {page.schema.buttons.map((b) => (
                <option key={b} value={b}>
                  {t(BUTTON_LABELS[b])}
                </option>
              ))}
            </select>
            <span className="text-xs font-normal text-santan-500">{t("Uses the contact details on your listing.")}</span>
          </label>
          <PhotoPicker placeId={placeId} photos={page.photos} label={tc(t("Banner photo"))} value={data.image ? [data.image] : []} onChange={(ids) => set({ image: ids[ids.length - 1] })} />
        </div>
      );
    case "about":
      return (
        <div className="flex flex-col gap-4">
          {heading}
          {text("body", tc(t("About your business")), { multiline: true, required: true })}
        </div>
      );
    case "offerings":
      return (
        <div className="flex flex-col gap-4">
          {heading}
          <ItemList
            items={data.items ?? []}
            max={page.schema.max.offerings}
            addLabel={tc(t("Add an item"))}
            onChange={(items) => set({ items })}
            render={(item, i, update) => (
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem]">
                <TextBox id={id(`item-${i}-name`)} label={tc(t("Name"))} value={item.name} locale={locale} max={80} required error={errors[`${path}.items.${i}.name.en`]} onChange={(v) => update({ name: v })} />
                <label className="flex flex-col gap-1.5 text-sm font-semibold">
                  {tc(t("Price"))}
                  <input type="text" value={item.price ?? ""} maxLength={30} placeholder="RM 8.50" onChange={(e) => update({ price: e.target.value })} className={`${inputClass} h-11`} />
                </label>
                <div className="sm:col-span-2">
                  <TextBox id={id(`item-${i}-description`)} label={tc(t("Description"))} value={item.description} locale={locale} max={240} onChange={(v) => update({ description: v })} />
                </div>
                <div className="sm:col-span-2">
                  <PhotoPicker placeId={placeId} photos={page.photos} label={tc(t("Photo (optional)"))} value={item.image ? [item.image] : []} onChange={(ids) => update({ image: ids[ids.length - 1] })} />
                </div>
              </div>
            )}
          />
        </div>
      );
    case "gallery":
      return (
        <div className="flex flex-col gap-4">
          {heading}
          <PhotoPicker placeId={placeId} photos={page.photos} multiple max={page.schema.max.gallery} label={tc(t("Photos to show"))} value={data.images ?? []} onChange={(images) => set({ images })} />
        </div>
      );
    case "faq":
      return (
        <div className="flex flex-col gap-4">
          {heading}
          <ItemList
            items={data.items ?? []}
            max={page.schema.max.faq}
            addLabel={tc(t("Add a question"))}
            onChange={(items) => set({ items })}
            render={(item, i, update) => (
              <div className="flex flex-col gap-3">
                <TextBox id={id(`q-${i}`)} label={tc(t("Question"))} value={item.question} locale={locale} max={160} required error={errors[`${path}.items.${i}.question.en`]} onChange={(v) => update({ question: v })} />
                <TextBox id={id(`a-${i}`)} label={tc(t("Answer"))} value={item.answer} locale={locale} max={800} multiline required error={errors[`${path}.items.${i}.answer.en`]} onChange={(v) => update({ answer: v })} />
              </div>
            )}
          />
        </div>
      );
    case "contact": {
      const show = data.show ?? [];
      return (
        <div className="flex flex-col gap-4">
          {heading}
          {text("note", tc(t("A note for customers")), { multiline: true })}
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold">{tc(t("Buttons to show"))}</legend>
            <div className="flex flex-wrap gap-2">
              {Object.entries(CONTACT_LABELS).map(([key, label]) => (
                <label key={key} className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border px-3 text-sm font-semibold ${show.includes(key) ? "border-pandan-600 bg-pandan-50 dark:bg-pandan-950" : "border-santan-300 dark:border-santan-700"}`}>
                  <input type="checkbox" className="size-4 accent-pandan-600" checked={show.includes(key)} onChange={(e) => set({ show: e.target.checked ? [...show, key] : show.filter((x) => x !== key) })} />
                  {t(label)}
                </label>
              ))}
            </div>
            <p className="text-xs text-santan-500">{t("None ticked shows every contact on your listing. Edit the details themselves on Details & hours.")}</p>
          </fieldset>
        </div>
      );
    }
    default:
      return (
        <div className="flex flex-col gap-4">
          {heading}
          {fromListing(t(SECTION_LABELS[sectionKey].hint))}
        </div>
      );
  }
}

/** A list of items (menu entries, questions) that can be added, removed and moved. */
function ItemList({
  items,
  max,
  addLabel,
  onChange,
  render,
}: {
  items: Item[];
  max: number;
  addLabel: string;
  onChange: (next: Item[]) => void;
  render: (item: Item, index: number, update: (patch: Partial<Item>) => void) => React.ReactNode;
}) {
  const t = useT();
  const tc = useTitleCase();
  const [removing, setRemoving] = useState<number | null>(null);
  const isEmpty = (item: Item) => !Object.values(item).some((v) => (typeof v === "string" ? v.trim() : v && Object.values(v).some((x) => String(x ?? "").trim())));
  const remove = (i: number) => onChange(items.filter((_, j) => j !== i));
  const update = (i: number) => (patch: Partial<Item>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const move = (i: number, by: -1 | 1) => {
    const to = i + by;
    if (to < 0 || to >= items.length) return;
    const copy = [...items];
    [copy[i], copy[to]] = [copy[to], copy[i]];
    onChange(copy);
  };
  return (
    <div className="item-list flex flex-col gap-3">
      {items.map((item, i) => (
        <div key={i} className="flex flex-col gap-3 rounded-xl border border-santan-200 p-3 dark:border-santan-800">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold">#{i + 1}</span>
            <span className="flex gap-1">
              <SmallButton label={t("Move up")} disabled={i === 0} onClick={() => move(i, -1)}>
                <ArrowUp className="size-4" aria-hidden />
              </SmallButton>
              <SmallButton label={t("Move down")} disabled={i === items.length - 1} onClick={() => move(i, 1)}>
                <ArrowDown className="size-4" aria-hidden />
              </SmallButton>
              <SmallButton label={t("Remove")} onClick={() => (isEmpty(item) ? remove(i) : setRemoving(i))}>
                <Trash2 className="size-4" aria-hidden />
              </SmallButton>
            </span>
          </div>
          {render(item, i, update(i))}
        </div>
      ))}
      <button
        type="button"
        disabled={items.length >= max}
        onClick={() => onChange([...items, {}])}
        className="inline-flex h-10 items-center gap-1.5 self-start rounded-full border border-dashed border-santan-400 px-4 text-sm font-bold hover:bg-santan-100 disabled:opacity-50 dark:hover:bg-santan-800"
      >
        <Plus className="size-4" aria-hidden />
        {addLabel}
      </button>
      {items.length >= max ? <p className="text-xs text-santan-500">{t("That is the most items this section can hold.")}</p> : null}
      <ConfirmDialog
        open={removing !== null}
        title={tc(t("Remove this item?"))}
        confirmLabel={tc(t("Remove"))}
        cancelLabel={tc(t("Keep it"))}
        onConfirm={() => {
          if (removing !== null) remove(removing);
          setRemoving(null);
        }}
        onCancel={() => setRemoving(null)}
      >
        {t("It disappears from your draft. It only leaves the website after you save and our team approves the change.")}
      </ConfirmDialog>
    </div>
  );
}

function SmallButton({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" title={label} aria-label={label} disabled={disabled} onClick={onClick} className="flex size-8 items-center justify-center rounded-full hover:bg-santan-100 disabled:opacity-30 dark:hover:bg-santan-800">
      {children}
    </button>
  );
}
