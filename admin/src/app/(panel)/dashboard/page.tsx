"use client";

import { useToDo } from "@/components/dashboard/use-to-do";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth";
import { AppWindow, CalendarPlus, ChevronRight, CircleCheck, ExternalLink, FilePlus, GalleryHorizontal, PenLine, Store, TextCursorInput, UserPlus, type LucideIcon } from "lucide-react";
import Link from "next/link";

const greeting = () => {
  const hour = Number(new Intl.DateTimeFormat("en-MY", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Kuala_Lumpur" }).format(new Date()));
  return hour < 12 ? "Selamat Pagi" : hour < 19 ? "Selamat Petang" : "Selamat Malam";
};

/** The things people come here to add. */
const ADD: { href: string; icon: LucideIcon; label: string; permission: string }[] = [
  { href: "/news/create", icon: PenLine, label: "Write a Story", permission: "news.write" },
  { href: "/events/create", icon: CalendarPlus, label: "Add an Event", permission: "events.manage" },
  { href: "/directory/businesses/create", icon: Store, label: "Add a Business", permission: "directory.manage" },
  { href: "/banners/create", icon: GalleryHorizontal, label: "Add a Home Banner", permission: "banners.manage" },
  { href: "/marquee/create", icon: TextCursorInput, label: "Add Moving Text", permission: "banners.manage" },
  { href: "/popups/create", icon: AppWindow, label: "Add a Popup", permission: "banners.manage" },
  { href: "/billing/invoices/create", icon: FilePlus, label: "Make an Invoice", permission: "billing.manage" },
  { href: "/users/create", icon: UserPlus, label: "Add a Staff Member", permission: "users.create" },
];

export default function DashboardPage() {
  const { user, can } = useAuth();
  const { items, loading, failed } = useToDo();
  const add = ADD.filter((item) => can(item.permission));

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${user?.name.split(" ")[0] ?? ""}`}
        description="Start with what is waiting, or add something new."
        actions={
          <Button asChild variant="outline">
            <a href={process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"} target="_blank" rel="noreferrer">
              <ExternalLink />
              See the Website
            </a>
          </Button>
        }
      />

      <section className="dashboard-to-do flex flex-col gap-3" aria-labelledby="to-do-title">
        <h2 id="to-do-title" className="font-heading text-lg font-bold">
          Waiting for You
        </h2>
        {items.length ? (
          <ul className="flex flex-col gap-2">
            {items.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="to-do-item panel-card group flex items-center gap-4 !p-4 transition-colors hover:border-primary">
                  <span className="to-do-icon hidden size-11 shrink-0 items-center justify-center rounded-lg bg-marigold-400 text-gula-900 sm:flex">
                    <item.icon className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="to-do-title block font-heading font-bold">
                      {item.count} {item.count === 1 ? item.one : item.many}
                    </span>
                    <span className="to-do-help block text-sm text-muted-foreground">{item.help}</span>
                  </span>
                  <span className="to-do-open inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-primary group-hover:underline">
                    Open
                    <ChevronRight className="size-4" aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : loading ? (
          <Skeleton className="h-20 w-full rounded-xl" />
        ) : failed ? null : (
          <p className="to-do-empty panel-card flex items-center gap-3">
            <CircleCheck className="size-6 shrink-0 text-pandan-600" aria-hidden />
            All done. Nothing is waiting for you.
          </p>
        )}
        {failed ? <p className="to-do-failed panel-card text-sm">Some of this list couldn&apos;t load, so there may be more waiting. Please refresh the page.</p> : null}
      </section>

      {add.length ? (
        <section className="dashboard-add flex flex-col gap-3" aria-labelledby="add-title">
          <h2 id="add-title" className="font-heading text-lg font-bold">
            Add Something New
          </h2>
          <ul className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {add.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="add-item panel-card flex h-full flex-col gap-3 !p-4 font-heading font-bold transition-colors hover:border-primary">
                  <item.icon className="size-6 text-primary" aria-hidden />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {!user?.two_factor_enabled ? (
        <div className="dashboard-security-nudge flex flex-wrap items-center justify-between gap-3 rounded-xl border border-marigold-300 bg-marigold-50 p-4 dark:border-marigold-800 dark:bg-marigold-900/30">
          <p className="text-sm">
            <strong>Protect your account.</strong> Two-step sign-in stops anyone who learns your password from getting in.
          </p>
          <Button asChild size="sm">
            <Link href="/account/security">Set It Up</Link>
          </Button>
        </div>
      ) : null}
    </>
  );
}
