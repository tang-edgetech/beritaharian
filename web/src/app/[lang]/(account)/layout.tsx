import { AccountMenu } from "@/components/account/account-menu";
import { Suspense, type ReactNode } from "react";

/** The signed-in reader's area: the menu on the left (above, on phones) stays while the section on the right changes. */
export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <div className="account-area site-container grid grid-cols-[minmax(0,1fr)] items-start gap-6 py-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-10 lg:py-10">
      <Suspense fallback={<div className="h-28 animate-pulse rounded-card bg-santan-100 lg:h-96 dark:bg-santan-900" aria-busy />}>
        <AccountMenu />
      </Suspense>
      <div className="account-content min-w-0">{children}</div>
    </div>
  );
}
