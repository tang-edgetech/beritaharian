import { DEFAULT_LANG, intlLocale, type Lang } from "@/i18n/config";

/*
  Dates in Melaka time, in the reader's language. Pass the page language as the last argument
  (server: await getLang(); client: useLang()). Without it, English is used.
*/

const timeZone = "Asia/Kuala_Lumpur";

const formatters = new Map<string, Intl.DateTimeFormat>();
function formatter(lang: Lang, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${lang}|${JSON.stringify(options)}`;
  let found = formatters.get(key);
  if (!found) {
    found = new Intl.DateTimeFormat(intlLocale(lang), { ...options, timeZone });
    formatters.set(key, found);
  }
  return found;
}

/** "Wednesday, 25 November 2026" / "Rabu, 25 November 2026" */
export const formatLongDate = (value: string | Date, lang: Lang = DEFAULT_LANG) =>
  formatter(lang, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(value));

/** "25 Nov 2026" / "25 Nov 2026" */
export const formatDate = (value: string | null | undefined, lang: Lang = DEFAULT_LANG) =>
  value ? formatter(lang, { day: "numeric", month: "short", year: "numeric" }).format(new Date(value)) : "";

/** "25 Nov 2026, 3:05 pm" / "25 Nov 2026, 3:05 PTG" */
export const formatDateTime = (value: string | null | undefined, lang: Lang = DEFAULT_LANG) =>
  value ? formatter(lang, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(value)) : "";

/** "Wednesday, 25 November" / "Rabu, 25 November" / "11月25日星期三" for the masthead, in the page language. */
export const formatDay = (value: Date, lang: Lang = DEFAULT_LANG) => formatter(lang, { weekday: "long", day: "numeric", month: "long" }).format(value);
