import { msg } from "@/i18n/translate";
import type { SiteColor, SitePageKey } from "@cendol/api-client";

/*
  Looks for business websites. Colours are full Tailwind class names (so the build keeps them);
  templates change the welcome banner, how offerings are laid out and what the "menu" page is called.
*/

export interface SiteTheme {
  /** the welcome banner when there is no photo, and the header strip */
  hero: string;
  /** headings and small accents */
  accent: string;
  /** the main buttons */
  button: string;
  /** soft section backgrounds */
  soft: string;
  border: string;
  /** small labels such as prices */
  chip: string;
}

export const SITE_THEMES: Record<SiteColor, SiteTheme> = {
  pandan: {
    hero: "bg-pandan-800 text-white",
    accent: "text-pandan-700 dark:text-pandan-300",
    button: "bg-pandan-700 text-white hover:bg-pandan-800",
    soft: "bg-pandan-50 dark:bg-pandan-950",
    border: "border-pandan-200 dark:border-pandan-800",
    chip: "bg-pandan-100 text-pandan-800 dark:bg-pandan-900 dark:text-pandan-100",
  },
  satay: {
    hero: "bg-satay-700 text-white",
    accent: "text-satay-700 dark:text-satay-400",
    button: "bg-satay-500 text-white hover:bg-satay-700",
    soft: "bg-marigold-50 dark:bg-gula-950",
    border: "border-marigold-200 dark:border-gula-800",
    chip: "bg-marigold-100 text-satay-700 dark:bg-gula-900 dark:text-satay-400",
  },
  marigold: {
    hero: "bg-marigold-300 text-gula-950",
    accent: "text-marigold-700 dark:text-marigold-300",
    button: "bg-marigold-400 text-gula-950 hover:bg-marigold-500",
    soft: "bg-marigold-50 dark:bg-gula-950",
    border: "border-marigold-200 dark:border-marigold-800",
    chip: "bg-marigold-100 text-marigold-800 dark:bg-marigold-900 dark:text-marigold-100",
  },
  gula: {
    hero: "bg-gula-800 text-coconut",
    accent: "text-gula-700 dark:text-gula-300",
    button: "bg-gula-800 text-coconut hover:bg-gula-900",
    soft: "bg-gula-50 dark:bg-gula-950",
    border: "border-gula-200 dark:border-gula-800",
    chip: "bg-gula-100 text-gula-800 dark:bg-gula-900 dark:text-gula-100",
  },
  santan: {
    hero: "bg-santan-100 text-gula-900 dark:bg-santan-900 dark:text-coconut",
    accent: "text-gula-700 dark:text-santan-300",
    button: "bg-gula-800 text-coconut hover:bg-gula-900",
    soft: "bg-santan-100 dark:bg-santan-900",
    border: "border-santan-200 dark:border-santan-800",
    chip: "bg-santan-200 text-gula-800 dark:bg-santan-800 dark:text-santan-100",
  },
  laut: {
    hero: "bg-sky-800 text-white",
    accent: "text-sky-700 dark:text-sky-300",
    button: "bg-sky-700 text-white hover:bg-sky-800",
    soft: "bg-sky-50 dark:bg-sky-950",
    border: "border-sky-200 dark:border-sky-800",
    chip: "bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-100",
  },
};

export interface TemplateStyle {
  /** "split": photo beside the words; "cover": words over a full-width photo */
  hero: "split" | "cover";
  /** "list": a menu with dotted price lines; "cards": a grid of cards */
  offerings: "list" | "cards";
  /** name of the second page and the default heading of the offerings section */
  offeringsLabel: string;
}

export const TEMPLATE_STYLES: Record<string, TemplateStyle> = {
  warung: { hero: "split", offerings: "list", offeringsLabel: msg("Menu") },
  kedai: { hero: "split", offerings: "cards", offeringsLabel: msg("Products") },
  servis: { hero: "split", offerings: "list", offeringsLabel: msg("Services") },
  venue: { hero: "cover", offerings: "cards", offeringsLabel: msg("Packages") },
};

export const templateStyle = (template: string): TemplateStyle => TEMPLATE_STYLES[template] ?? TEMPLATE_STYLES.warung;

export function pageLabel(page: SitePageKey, style: TemplateStyle): string {
  return { home: msg("Home"), menu: style.offeringsLabel, gallery: msg("Gallery"), about: msg("About"), contact: msg("Contact") }[page];
}
