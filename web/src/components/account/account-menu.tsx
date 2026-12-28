"use client";

import { ConfirmDialog } from "@/components/site/confirm-dialog";
import Link from "@/components/site/link";
import { useT, useTitleCase } from "@/i18n/client";
import { usePathname, useRouter } from "@/i18n/navigation";
import { msg } from "@/i18n/translate";
import { readerApi, session, useReader } from "@/lib/auth";
import { LogOut, ShieldCheck, Siren, Star, Store, UserRound, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/** Every section is a page of its own; /profile also opens the first one (next.config.ts). */
const SECTIONS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/account", label: msg("Your profile"), icon: UserRound },
  { href: "/account/reviews", label: msg("Your reviews"), icon: Star },
  { href: "/account/reports", label: msg("Your reports"), icon: Siren },
  { href: "/my-business", label: msg("Places you manage"), icon: Store },
  { href: "/account/privacy", label: msg("Privacy and your data"), icon: ShieldCheck },
];

/** Who is signed in, the sections of their account and Sign Out: a panel on wide screens, a row to swipe on phones. */
export function AccountMenu() {
  const t = useT();
  const tc = useTitleCase();
  const pathname = usePathname();
  const reader = useReader();
  const current = useRef<HTMLAnchorElement>(null);
  const activeHref = SECTIONS.filter((s) => pathname === s.href || pathname.startsWith(`${s.href}/`)).sort((a, b) => b.href.length - a.href.length)[0]?.href;

  // on phones the row may hide the section they are in
  useEffect(() => {
    const link = current.current;
    const row = link?.closest("ul");
    if (link && row) row.scrollLeft = link.offsetLeft - (row.clientWidth - link.offsetWidth) / 2;
  }, [activeHref]);

  return (
    <aside className="account-menu flex min-w-0 flex-col gap-4 rounded-card border border-santan-200 bg-white p-4 lg:sticky lg:top-32 dark:border-santan-800 dark:bg-santan-900">
      <div className="account-menu-reader flex items-center gap-3">
        <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-marigold-400 text-lg font-black text-gula-900" aria-hidden>
          {reader?.name.slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="account-menu-name truncate font-display text-lg leading-tight font-black text-gula-900 dark:text-coconut">{reader?.name ?? tc(t("Your account"))}</p>
          {reader?.email ? <p className="account-menu-email truncate text-sm text-santan-600 dark:text-santan-300">{reader.email}</p> : null}
        </div>
        <SignOutButton className="lg:hidden" compact />
      </div>
      <nav className="account-menu-sections border-t border-santan-200 pt-3 dark:border-santan-800" aria-label={t("Your account")}>
        <ul className="no-scrollbar relative -mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
          {SECTIONS.map((section) => {
            const active = section.href === activeHref;
            return (
              <li key={section.href} className="shrink-0">
                <Link
                  ref={active ? current : undefined}
                  href={section.href}
                  // the menu stays where it is, so only the right side changes
                  transitionTypes={undefined}
                  aria-current={active ? "page" : undefined}
                  className={`account-menu-link flex min-h-11 items-center gap-2.5 rounded-xl px-3.5 text-sm font-bold ${active ? "is-active bg-marigold-400 text-gula-900" : "text-santan-700 hover:bg-santan-100 dark:text-santan-200 dark:hover:bg-santan-800"}`}
                >
                  <section.icon className="size-4.5 shrink-0" aria-hidden />
                  {tc(t(section.label))}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="hidden border-t border-santan-200 pt-3 lg:block dark:border-santan-800">
        <SignOutButton className="w-full" />
      </div>
    </aside>
  );
}

function SignOutButton({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  const t = useT();
  const tc = useTitleCase();
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    try {
      await readerApi.post("auth/logout");
    } catch {
      /* signed out on this device either way */
    }
    setAsking(false);
    setBusy(false);
    // leave first: the page would otherwise send a signed-out reader to the sign-in page
    router.push("/");
    session.clear();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setAsking(true)}
        aria-label={compact ? tc(t("Sign out")) : undefined}
        title={compact ? tc(t("Sign out")) : undefined}
        className={`account-sign-out inline-flex min-h-11 items-center gap-2.5 rounded-xl px-3.5 text-sm font-bold text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950 ${className}`}
      >
        <LogOut className="size-4.5 shrink-0" aria-hidden />
        {compact ? null : tc(t("Sign out"))}
      </button>
      <ConfirmDialog open={asking} title={t("Sign out on this device?")} confirmLabel={t("Yes, sign out")} cancelLabel={t("Stay signed in")} busy={busy} onConfirm={signOut} onCancel={() => setAsking(false)} />
    </>
  );
}
