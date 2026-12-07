import { account } from "./account";
import { business } from "./business";
import { civic } from "./civic";
import { common } from "./common";
import { legal } from "./legal";
import { legalExtra } from "./legal-extra";
import { news } from "./news";
import { places } from "./places";
import { website } from "./website";

/** Bahasa Melayu for the public site, keyed by the English sentence. See docs/glossary-ms.md for the words we use. */
export const ms: Record<string, string> = { ...common, ...news, ...places, ...civic, ...account, ...business, ...legal, ...legalExtra, ...website };
