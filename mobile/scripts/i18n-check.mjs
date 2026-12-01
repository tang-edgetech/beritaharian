/*
  Lists English sentences used with t("...") (or plural(t, n, "...", "...")) that have no Bahasa Melayu or Chinese yet,
  and dictionary entries no longer used. Run (in mobile/): npm run i18n:check
  Only plain string literals are found; build sentences with {placeholders}, never by joining strings.
*/
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../src/", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (/\.(tsx?|mjs)$/.test(name)) files.push(path);
  }
})(root);

const literal = '"((?:[^"\\\\]|\\\\.)*)"';
const callT = new RegExp(String.raw`\b(?:t|msg)\(\s*` + literal, "g");
const callPlural = new RegExp(String.raw`\bplural\(\s*t\s*,[^,]+,\s*` + literal + String.raw`\s*,\s*` + literal, "g");

const used = new Set();
for (const file of files) {
  if (file.includes(join("src", "i18n"))) continue;
  const text = readFileSync(file, "utf8");
  for (const m of text.matchAll(callT)) used.add(JSON.parse(`"${m[1]}"`));
  for (const m of text.matchAll(callPlural)) {
    used.add(JSON.parse(`"${m[1]}"`));
    used.add(JSON.parse(`"${m[2]}"`));
  }
}

const entry = new RegExp(String.raw`^\s*` + literal + String.raw`\s*:\s*` + literal, "gm");
const NAMES = { ms: "Bahasa Melayu", zh: "Chinese" };
let missingTotal = 0;
const summary = [];
for (const locale of Object.keys(NAMES)) {
  const dictionary = new Map();
  const dir = join(root, "i18n", locale);
  for (const name of readdirSync(dir)) {
    const text = readFileSync(join(dir, name), "utf8");
    for (const m of text.matchAll(entry)) {
      const key = JSON.parse(`"${m[1]}"`);
      if (dictionary.has(key)) console.log(`[${locale}] Listed twice (${name} and ${dictionary.get(key)}): ${key}`);
      dictionary.set(key, name);
    }
  }
  const missing = [...used].filter((key) => !dictionary.has(key)).sort();
  const unused = [...dictionary.keys()].filter((key) => !used.has(key)).sort();
  for (const key of missing) console.log(`[${locale}] No ${NAMES[locale]} yet: ${key}`);
  for (const key of unused) console.log(`[${locale}] Not used any more (${dictionary.get(key)}): ${key}`);
  missingTotal += missing.length;
  summary.push(`${NAMES[locale]}: ${missing.length} missing, ${unused.length} unused`);
}
console.log(`\n${used.size} sentences. ${summary.join("; ")}.`);
process.exitCode = missingTotal > 0 ? 1 : 0;
