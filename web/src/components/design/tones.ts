import type { CategoryColor } from "@cendol/api-client";

/** The solid colours of the bold look. Every pair is readable with small text, in light and dark mode. */
export type BoldTone = "gula" | "satay" | "marigold" | "pandan" | "cream";

export const BOLD_TONE: Record<BoldTone, string> = {
  gula: "bg-gula-800 text-coconut",
  satay: "bg-satay-600 text-coconut",
  marigold: "bg-marigold-400 text-gula-900",
  pandan: "bg-pandan-700 text-coconut",
  cream: "bg-gula-100 text-gula-900 dark:bg-coconut",
};

/** A second shade of each colour, for a card right after one of the same colour, so the two don't run together. */
export const BOLD_TONE_ALT: Record<BoldTone, string> = {
  gula: "bg-gula-600 text-coconut",
  satay: "bg-satay-700 text-coconut",
  marigold: "bg-marigold-200 text-gula-900",
  pandan: "bg-pandan-900 text-coconut",
  cream: "bg-gula-200 text-gula-900",
};

/** The bold colour of a news section or business category, from the colour staff chose for it. */
export const CATEGORY_BOLD: Record<CategoryColor, BoldTone> = {
  pandan: "pandan",
  marigold: "marigold",
  gula: "gula",
  satay: "satay",
  santan: "cream",
};

const TONES = Object.keys(BOLD_TONE) as BoldTone[];

/**
 * The colours of a row of cards from the colour each one asks for. A card right after one of the same colour gets the
 * second shade. With `mix` (all cards ask for the same colour, e.g. one section's page) the colours take turns instead.
 */
export function shareTones(wanted: BoldTone[], mix: boolean): { tone: BoldTone; alt: boolean }[] {
  const first = TONES.indexOf(wanted[0]);
  const shared: { tone: BoldTone; alt: boolean }[] = [];
  wanted.forEach((tone, i) => {
    if (mix) shared.push({ tone: TONES[(first + i) % TONES.length], alt: false });
    else shared.push({ tone, alt: i > 0 && tone === wanted[i - 1] && !shared[i - 1].alt });
  });
  return shared;
}
