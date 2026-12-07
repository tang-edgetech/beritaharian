import Link from "@/components/site/link";
import { getServerT, getServerTitleCase } from "@/i18n/server";

export default async function NotFound() {
  const [t, tc] = await Promise.all([getServerT(), getServerTitleCase()]);
  return (
    <div className="not-found site-container flex flex-col items-start gap-4 py-16">
      <p className="font-display text-6xl font-black text-marigold-400">404</p>
      <h1 className="page-heading">{t("We couldn't find that page")}</h1>
      <p className="page-lead">{t("The story may have been moved or taken down. Try searching for it instead.")}</p>
      <div className="flex flex-wrap gap-2">
        <Link href="/" className="inline-flex h-11 items-center rounded-full bg-gula-900 px-5 font-bold text-coconut dark:bg-marigold-400 dark:text-gula-900">
          {tc(t("Today's news"))}
        </Link>
        <Link href="/search" className="inline-flex h-11 items-center rounded-full border border-santan-300 px-5 font-bold dark:border-santan-700">
          {t("Search")}
        </Link>
      </div>
    </div>
  );
}
