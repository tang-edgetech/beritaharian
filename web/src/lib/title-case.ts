/*
  Title Case for labels and headings on the public site ("Privacy Notice", "Notis Privasi").
  Use it on text that is already translated, so the dictionary keys stay as they are:
    server: const tc = await getServerTitleCase();  <h2>{tc(t("Contact us"))}</h2>
    client: const tc = useTitleCase();               <button>{tc(t("Sign in"))}</button>
  Only for labels and headings: never body sentences, descriptions, placeholders, messages or text from the API.
  Chinese has no letter case, so it comes back unchanged.
*/

const MINOR_WORDS: Record<string, ReadonlySet<string>> = {
  en: new Set(["a", "an", "the", "and", "but", "or", "nor", "for", "so", "yet", "as", "at", "by", "in", "of", "off", "on", "per", "to", "up", "via", "vs"]),
  ms: new Set(["dan", "di", "ke", "dari", "daripada", "untuk", "yang", "atau", "dengan", "pada", "oleh", "bagi", "kepada", "serta", "tentang"]),
};

/** Leading and trailing punctuation around a word: quotes, brackets, full stops and the like. */
const EDGE = /^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u;

/** Words we leave alone: "WhatsApp", "PDPA", "IP", "iPhone", e-mail and web addresses. */
function keepAsIs(core: string): boolean {
  if (/[@/]|\.\p{L}/u.test(core)) return true;
  const letters = core.replace(/[^\p{L}]/gu, "");
  if (letters.length > 1 && letters === letters.toUpperCase() && letters !== letters.toLowerCase()) return true;
  return /^.+\p{Lu}/u.test(core.replace(/-\p{Lu}/gu, "-"));
}

function capitalise(part: string): string {
  return part.charAt(0).toLocaleUpperCase() + part.slice(1);
}

/** "terms of use" → "Terms of Use"; "notis privasi" → "Notis Privasi"; Chinese is returned as it is. */
export function titleCase(text: string, lang: string): string {
  const minor = MINOR_WORDS[lang];
  if (!minor || !text) return text;

  const tokens = text.split(/(\s+)/);
  const wordIndexes = tokens.map((token, index) => (token.trim() ? index : -1)).filter((index) => index >= 0);
  const first = wordIndexes[0];
  const last = wordIndexes[wordIndexes.length - 1];

  let startsClause = true;
  return tokens
    .map((token, index) => {
      if (!token.trim()) return token;
      const [, lead = "", core = "", tail = ""] = EDGE.exec(token) ?? [];
      const forceCapital = index === first || index === last || startsClause;
      startsClause = /[:—–!?]$/.test(tail) || /^[—–]$/.test(token);
      if (!core || keepAsIs(core)) return token;

      const lower = core.toLocaleLowerCase();
      if (!forceCapital && minor.has(lower)) return lead + lower + tail;
      return lead + core.split("-").map(capitalise).join("-") + tail;
    })
    .join("");
}
