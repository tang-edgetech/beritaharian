"use client";

import { MediaImage } from "@/components/news/media-image";
import Link from "@/components/site/link";
import { useT, useTitleCase } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import type { MediaItem, SiteButton, SiteColor, SiteLocale, SitePageKey, SiteSectionKey, SiteState, SiteText } from "@cendol/api-client";
import { Check, ImagePlus } from "lucide-react";
import type { Tone } from "../sales-bits";

/* Pieces shared by the owner's Website tab (overview, template, content). */

export const SECTION_LABELS: Record<SiteSectionKey, { label: string; hint: string }> = {
  hero: { label: msg("Welcome banner"), hint: msg("The first thing visitors see: a photo, a short line and your main button.") },
  about: { label: msg("About us"), hint: msg("Your story in a few lines: who you are and what makes you different.") },
  offerings: { label: msg("Menu, products or services"), hint: msg("What you sell, with prices if you like.") },
  gallery: { label: msg("Photo gallery"), hint: msg("Pick photos from your place's photos.") },
  promotions: { label: msg("Promotions"), hint: msg("Shows your live promotions automatically.") },
  hours: { label: msg("Opening hours and map"), hint: msg("Comes from your listing's hours and branches.") },
  reviews: { label: msg("Reviews"), hint: msg("Shows your latest reviews from Cendol Satay readers.") },
  faq: { label: msg("Questions and answers"), hint: msg("Answer what customers often ask.") },
  contact: { label: msg("Contact us"), hint: msg("Buttons for WhatsApp, call, email and your social pages.") },
};

export const PAGE_LABELS: Record<SitePageKey, string> = {
  home: msg("Home"),
  menu: msg("Menu"),
  gallery: msg("Gallery"),
  about: msg("About"),
  contact: msg("Contact"),
};

export const BUTTON_LABELS: Record<SiteButton, string> = {
  whatsapp: msg("Chat on WhatsApp"),
  call: msg("Call us"),
  directions: msg("Get directions"),
  email: msg("Email us"),
  website: msg("Visit our website"),
};

export const CONTACT_LABELS: Record<string, string> = {
  whatsapp: "WhatsApp",
  phone: msg("Phone"),
  email: msg("Email"),
  website: msg("Website"),
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
};

export const COLOR_SWATCH: Record<SiteColor, { label: string; className: string }> = {
  pandan: { label: msg("Pandan green"), className: "bg-pandan-600" },
  satay: { label: msg("Satay orange"), className: "bg-satay-500" },
  marigold: { label: msg("Marigold yellow"), className: "bg-marigold-400" },
  gula: { label: msg("Gula Melaka brown"), className: "bg-gula-800" },
  santan: { label: msg("Santan cream"), className: "bg-santan-200" },
  laut: { label: msg("Straits blue"), className: "bg-sky-700" },
};

export const STATE_INFO: Record<SiteState, { label: string; tone: Tone }> = {
  draft: { label: msg("Draft"), tone: "quiet" },
  in_review: { label: msg("Waiting for review"), tone: "wait" },
  live: { label: msg("Live"), tone: "good" },
  live_update_pending: { label: msg("Live, changes in review"), tone: "wait" },
  rejected: { label: msg("Changes needed"), tone: "bad" },
  suspended: { label: msg("Paused by our team"), tone: "bad" },
  offline: { label: msg("Offline: plan ended"), tone: "bad" },
};

export const LOCALES: { key: SiteLocale; label: string }[] = [
  { key: "en", label: "English" },
  { key: "ms", label: "Bahasa Melayu" },
  { key: "zh", label: "中文" },
];

export const inputClass =
  "w-full rounded-xl border border-santan-300 bg-white px-3.5 outline-none focus:border-pandan-500 focus:ring-2 focus:ring-pandan-200 aria-invalid:border-red-500 dark:border-santan-700 dark:bg-santan-950 dark:focus:ring-pandan-900";

/** Which language the owner is typing in; English is required, the others are optional. */
export function LanguageSwitch({ value, onChange }: { value: SiteLocale; onChange: (next: SiteLocale) => void }) {
  const t = useT();
  return (
    <div className="site-language-switch flex flex-wrap items-center gap-2" role="radiogroup" aria-label={t("Writing in")}>
      <span className="text-sm font-semibold text-santan-600 dark:text-santan-300">{t("Writing in")}</span>
      {LOCALES.map((l) => (
        <button
          key={l.key}
          type="button"
          role="radio"
          aria-checked={value === l.key}
          onClick={() => onChange(l.key)}
          className={`h-9 rounded-full border px-3 text-sm font-bold ${value === l.key ? "border-gula-900 bg-gula-900 text-coconut dark:border-marigold-400 dark:bg-marigold-400 dark:text-gula-900" : "border-santan-300 hover:bg-santan-100 dark:border-santan-700 dark:hover:bg-santan-800"}`}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}

/** A text box for one language of a SiteText value; shows the English as a placeholder when writing a translation. */
export function TextBox({
  id,
  label,
  value,
  locale,
  max,
  multiline = false,
  required = false,
  error,
  onChange,
}: {
  id: string;
  label: string;
  value: SiteText | undefined;
  locale: SiteLocale;
  max: number;
  multiline?: boolean;
  required?: boolean;
  error?: string;
  onChange: (next: SiteText) => void;
}) {
  const t = useT();
  const current = value?.[locale] ?? "";
  const placeholder = locale !== "en" && value?.en ? value.en : undefined;
  const set = (text: string) => onChange({ ...(value ?? {}), [locale]: text });
  const common = {
    id,
    value: current,
    maxLength: max,
    placeholder,
    "aria-invalid": Boolean(error) || undefined,
    "aria-describedby": error ? `${id}-error` : undefined,
  };
  const langName = LOCALES.find((l) => l.key === locale)?.label ?? locale;
  return (
    <div className="site-text-box flex flex-col gap-1.5">
      <label htmlFor={id} className="flex flex-wrap items-baseline justify-between gap-2 text-sm font-semibold">
        <span>
          {label}
          {required && locale === "en" ? <span className="text-red-700 dark:text-red-400"> *</span> : null}
        </span>
        <span className="text-xs font-normal text-santan-500">
          {langName} · {current.length}/{max}
        </span>
      </label>
      {multiline ? (
        <textarea {...common} rows={4} onChange={(e) => set(e.target.value)} className={`${inputClass} py-2.5`} />
      ) : (
        <input {...common} type="text" onChange={(e) => set(e.target.value)} className={`${inputClass} h-11`} />
      )}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-red-700 dark:text-red-400" role="alert">
          {error}
        </p>
      ) : locale !== "en" && !current ? (
        <p className="text-xs text-santan-500">{t("Left empty, visitors see the English.")}</p>
      ) : null}
    </div>
  );
}

/** Pick one photo (or several, with `multiple`) from the place's own photos. */
export function PhotoPicker({
  photos,
  value,
  onChange,
  placeId,
  multiple = false,
  max,
  label,
}: {
  photos: MediaItem[];
  value: string[];
  onChange: (next: string[]) => void;
  placeId: string;
  multiple?: boolean;
  max?: number;
  label: string;
}) {
  const t = useT();
  const tc = useTitleCase();
  if (!photos.length) {
    return (
      <div className="photo-picker-empty flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-santan-300 p-3 text-sm dark:border-santan-700">
        <span>{t("Add photos to your place first, then pick them here.")}</span>
        <Link href={`/my-business/${placeId}/photos`} className="inline-flex items-center gap-1 font-bold text-pandan-700 hover:underline dark:text-pandan-300">
          <ImagePlus className="size-4" aria-hidden />
          {tc(t("Go to Photos"))}
        </Link>
      </div>
    );
  }
  const full = multiple && max !== undefined && value.length >= max;
  return (
    <fieldset className="photo-picker flex flex-col gap-2">
      <legend className="mb-1 text-sm font-semibold">{label}</legend>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">
        {photos.map((p) => {
          const chosen = value.includes(p.id);
          const order = multiple && chosen ? value.indexOf(p.id) + 1 : null;
          return (
            <li key={p.id}>
              <button
                type="button"
                aria-pressed={chosen}
                disabled={!chosen && full}
                title={chosen ? t("Remove this photo") : t("Use this photo")}
                onClick={() => onChange(chosen ? value.filter((id) => id !== p.id) : multiple ? [...value, p.id] : [p.id])}
                className={`relative block w-full overflow-hidden rounded-xl border-2 disabled:opacity-40 ${chosen ? "border-pandan-600" : "border-transparent hover:border-santan-300"}`}
              >
                <MediaImage media={{ ...p, alt: "" }} sizes="120px" className="aspect-square w-full object-cover" />
                {chosen ? (
                  <span className="absolute top-1 right-1 flex size-6 items-center justify-center rounded-full bg-pandan-600 text-xs font-black text-white">
                    {order ?? <Check className="size-4" aria-hidden />}
                  </span>
                ) : null}
                <span className="sr-only">{p.alt || t("Photo")}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {multiple && max ? <p className="text-xs text-santan-500">{t("{count} of {max} chosen. They show in the order you pick them.", { count: value.length, max })}</p> : null}
    </fieldset>
  );
}
