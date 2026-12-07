import { localePath } from "@/i18n/config";
import { getLang } from "@/i18n/server";
import type { RouteParams } from "@/types/routes";
import { redirect } from "next/navigation";
import { Suspense } from "react";

/** /business/{id} opens the first tab. */
export default function BusinessPage({ params }: { params: RouteParams<"id"> }) {
  return (
    <Suspense fallback={null}>
      <Go params={params} />
    </Suspense>
  );
}

async function Go({ params }: { params: RouteParams<"id"> }) {
  const [{ id }, lang] = await Promise.all([params, getLang()]);
  redirect(localePath(lang, `/my-business/${id}/listing`));
  return null;
}
