import { BusinessHeader } from "@/components/business-page/business-header";
import { Suspense, type ReactNode } from "react";

/** The frame around a business's tabs: the header stays while the tabs (overview, reviews, branches, news) change under it. */
export default function BusinessLayout({ children, params }: { children: ReactNode; params: Promise<{ lang: string; slug: string }> }) {
  return (
    <article className="business-profile flex flex-col pb-6">
      <Suspense fallback={<HeaderSkeleton />}>
        <BusinessHeader params={params} />
      </Suspense>
      <Suspense fallback={<div className="site-container pt-8" aria-busy><div className="h-64 animate-pulse rounded-card bg-santan-100 dark:bg-santan-900" /></div>}>{children}</Suspense>
    </article>
  );
}

function HeaderSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy>
      <div className="h-72 animate-pulse bg-santan-200 sm:h-80 dark:bg-santan-800" />
      <div className="site-container w-full">
        <div className="h-14 animate-pulse rounded-card bg-santan-100 dark:bg-santan-900" />
      </div>
    </div>
  );
}
