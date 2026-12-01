import { account } from "./account";
import { civic } from "./civic";
import { common } from "./common";
import { news } from "./news";
import { places } from "./places";

/** All Bahasa Melayu sentences, keyed by the exact English text used in the code. */
export const ms: Record<string, string> = { ...common, ...news, ...places, ...civic, ...account };
