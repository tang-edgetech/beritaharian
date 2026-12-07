import { account } from "./account";
import { business } from "./business";
import { civic } from "./civic";
import { common } from "./common";
import { legal } from "./legal";
import { legalExtra } from "./legal-extra";
import { news } from "./news";
import { places } from "./places";
import { website } from "./website";

/** Simplified Chinese for the public site, keyed by the English sentence. See docs/glossary-zh.md for the words we use. */
export const zh: Record<string, string> = { ...common, ...news, ...places, ...civic, ...account, ...business, ...legal, ...legalExtra, ...website };
