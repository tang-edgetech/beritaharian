import { lang } from "next/root-params";
import { toLang, type Lang } from "./config";
import { getT, type Translate } from "./translate";
import { titleCase } from "@/lib/title-case";

/*
  The reader's language in server components and server-side data helpers, read from the [lang] root segment.
  Works inside "use cache" functions too: the language becomes part of the cache key automatically.
  (Not available in route handlers or client components; client components use useLang / useT.)
*/

export async function getLang(): Promise<Lang> {
  return toLang(await lang());
}

/** t() for server components: const t = await getServerT(); t("Today's news"). */
export async function getServerT(): Promise<Translate> {
  return getT(await getLang());
}

/** Title Case for labels and headings, after translating: const tc = await getServerTitleCase(); tc(t("Contact us")) → "Contact Us". */
export async function getServerTitleCase(): Promise<(text: string) => string> {
  const current = await getLang();
  return (text) => titleCase(text, current);
}
