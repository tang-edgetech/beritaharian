import { localePath } from "@/i18n/config";
import { getLang } from "@/i18n/server";
import type { SearchParams } from "@/types/routes";
import { permanentRedirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";

type Props = { params: Promise<{ slug: string; rest: string[] }>; searchParams: SearchParams };

/** Owner tools moved from /business/{id}/… to /my-business/{id}/…; old links (emails, bookmarks) still land in the right place. */
export default function OldOwnerAddress(props: Props) {
  return (
    <Suspense fallback={<div className="site-container h-96 py-6" aria-busy />}>
      <Forward {...props} />
    </Suspense>
  );
}

async function Forward({ params, searchParams }: Props): Promise<ReactNode> {
  const [{ slug, rest }, search, lang] = await Promise.all([params, searchParams, getLang()]);
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    for (const v of Array.isArray(value) ? value : value === undefined ? [] : [value]) query.append(key, v);
  }
  const path = `/my-business/${[slug, ...rest].map(encodeURIComponent).join("/")}`;
  return permanentRedirect(localePath(lang, query.size ? `${path}?${query}` : path));
}
