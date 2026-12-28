"use client";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useConfirm } from "@/components/confirm-dialog";
import { IconAction } from "@/components/icon-action";
import { setupStepPath, useAuth } from "@/lib/auth";
import { useIncidentSummary } from "@/lib/civic";
import { useDirectorySummary } from "@/lib/directory";
import { usePendingEvents } from "@/lib/events";
import { useNewsSummary } from "@/lib/news";
import { usePartnerSummary } from "@/lib/partners";
import { PROMOTIONS_VIEW, SALES_VIEW, useSalesSummary } from "@/lib/sales";
import { initials } from "@/lib/format";
import type { DirectorySummary, IncidentSummary, PartnerSummary, SalesSummary } from "@cendol/api-client";
import {
  ChevronDown,
  GalleryHorizontal,
  LayoutDashboard,
  LogOut,
  type LucideIcon,
  Megaphone,
  Menu,
  Moon,
  Newspaper,
  Settings,
  Siren,
  Store,
  Sun,
  Wallet,
} from "lucide-react";
import { useTheme } from "next-themes";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";

interface NavItem {
  href: string;
  label: string;
  /** Shown when the person has any of these. */
  permission?: string | string[];
  /** Lights this item for every page under this path (the most specific match wins). */
  match?: string;
  /** Shows a count of things waiting, from the directory or report summaries. */
  count?: (summary: Counts) => number | undefined;
}

interface Counts {
  directory?: DirectorySummary;
  incidents?: IncidentSummary;
  sales?: SalesSummary;
  partners?: PartnerSummary;
  events?: number;
  stories?: number;
}

interface NavSection {
  title: string;
  icon: LucideIcon;
  items: NavItem[];
}

const REPORT_STAFF = ["incidents.view", "incidents.verify", "incidents.export"];

/**
 * The menu: a few groups in everyday words, each opening to its pages. The page titles use the same words.
 * Things done every day come first.
 */
const NAV: NavSection[] = [
  {
    title: "News & Events",
    icon: Newspaper,
    items: [
      { href: "/news", label: "Stories", permission: ["news.write", "news.edit_any", "news.verify", "news.publish"] },
      { href: "/news/review", label: "Stories to Check", permission: ["news.verify", "news.publish"], count: (s) => s.stories },
      { href: "/events", label: "Events", permission: "events.manage", count: (s) => s.events },
      { href: "/news/categories", label: "News Categories", permission: "news.categories" },
    ],
  },
  {
    title: "Reports & Alerts",
    icon: Siren,
    items: [
      { href: "/incidents/queue/check", match: "/incidents", label: "Reports From Readers", permission: REPORT_STAFF, count: (s) => s.incidents?.to_check },
      { href: "/incidents/queue/alerts", label: "Alerts on the Website", permission: REPORT_STAFF },
      { href: "/incidents/types", label: "Report Types", permission: "incidents.types" },
    ],
  },
  {
    title: "Businesses",
    icon: Store,
    items: [
      { href: "/directory/businesses", label: "All Businesses", permission: ["directory.manage", "directory.claims", "reviews.moderate"], count: (s) => (s.directory ? (s.directory.new_places ?? 0) + (s.directory.website_links_to_check ?? 0) : undefined) },
      { href: "/directory/claims", label: "Ownership Claims", permission: "directory.claims", count: (s) => s.directory?.claims },
      { href: "/reviews", label: "Reviews", permission: "reviews.moderate", count: (s) => (s.directory ? s.directory.reviews_to_check + s.directory.reported_reviews : undefined) },
      { href: "/directory/photos", label: "Visitor Photos", permission: "directory.photos", count: (s) => s.directory?.photos_to_check },
      {
        href: "/directory/websites",
        label: "Business Websites",
        permission: "sites.manage",
        count: (s) => (s.directory ? (s.directory.websites_to_review ?? 0) + (s.directory.layout_requests ?? 0) : undefined),
      },
      { href: "/directory/categories", label: "Business Categories", permission: "directory.manage" },
    ],
  },
  {
    title: "Website Home Page",
    icon: GalleryHorizontal,
    items: [
      { href: "/banners", label: "Home Banners", permission: "banners.manage" },
      { href: "/marquee", label: "Moving Text", permission: "banners.manage" },
      { href: "/popups", label: "Popups", permission: "banners.manage" },
    ],
  },
  {
    title: "Plans & Adverts",
    icon: Megaphone,
    items: [
      { href: "/billing/promotions/review", match: "/billing/promotions", label: "Advert Bookings", permission: PROMOTIONS_VIEW, count: (s) => s.sales?.bookings_to_check },
      { href: "/billing/slots", label: "Advert Spaces", permission: SALES_VIEW },
      { href: "/billing/subscriptions/active", match: "/billing/subscriptions", label: "Subscriptions", permission: SALES_VIEW, count: (s) => s.sales?.subscriptions_past_due },
      { href: "/billing/plans", label: "Plans", permission: SALES_VIEW },
    ],
  },
  {
    title: "Money",
    icon: Wallet,
    items: [
      { href: "/billing/invoices", label: "Invoices", permission: "billing.view" },
      { href: "/billing/payments", label: "Payments", permission: "billing.view" },
      { href: "/billing/online/all", match: "/billing/online", label: "Online Payments", permission: "billing.view", count: (s) => s.sales?.online_to_review },
      { href: "/billing/customers", label: "Customers", permission: "billing.view" },
      { href: "/billing/expenses", label: "Expenses", permission: "billing.view" },
      { href: "/billing/credit-notes", label: "Credit Notes", permission: "billing.view" },
      { href: "/billing/reports", label: "Money Reports", permission: "billing.reports" },
    ],
  },
  {
    title: "Staff & Settings",
    icon: Settings,
    items: [
      { href: "/users", label: "Users", permission: "users.view" },
      { href: "/roles", label: "Roles & Permissions", permission: "roles.manage" },
      { href: "/partners", label: "Partners", permission: "partners.manage", count: (s) => (s.partners ? s.partners.feed_errors + s.partners.failed_webhooks : undefined) },
      { href: "/settings", label: "Settings" },
    ],
  },
];

const LINK = "sidebar-nav-link flex w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition-colors";
const LINK_IDLE = "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";
const LINK_ACTIVE = "is-active bg-sidebar-primary text-sidebar-primary-foreground";

function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="sidebar-nav-count rounded-full bg-marigold-400 px-1.5 text-xs font-bold text-gula-900 tabular-nums">
      {count}
      <span className="sr-only"> waiting</span>
    </span>
  );
}

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { can } = useAuth();
  const directory = useDirectorySummary();
  const incidents = useIncidentSummary();
  const sales = useSalesSummary();
  const partners = usePartnerSummary();
  const events = usePendingEvents();
  const news = useNewsSummary(can("news.verify") || can("news.publish"));
  const counts: Counts = {
    directory: directory.data,
    incidents: incidents.data,
    sales: sales.data,
    partners: partners.data,
    events: events.data,
    stories: (can("news.verify") ? (news.data?.to_verify ?? 0) : 0) + (can("news.publish") ? (news.data?.to_publish ?? 0) : 0),
  };
  // the most specific link wins: /news/review lights "Stories to Check", not "Stories"
  const activeHref = NAV.flatMap((s) => s.items)
    .map((item) => ({ href: item.href, match: item.match ?? item.href }))
    .filter(({ href, match }) => pathname === href || pathname === match || pathname.startsWith(`${match}/`))
    .sort((a, b) => (pathname === b.href ? 1 : 0) - (pathname === a.href ? 1 : 0) || b.match.length - a.match.length)[0]?.href;
  const activeGroup = NAV.find((s) => s.items.some((item) => item.href === activeHref))?.title;
  // one group is open at a time: the one for this page, until another is chosen
  const [chosen, setChosen] = useState<{ on?: string; group: string | null } | null>(null);
  const openGroup = chosen && chosen.on === activeGroup ? chosen.group : (activeGroup ?? null);
  const home = pathname === "/dashboard";

  return (
    <nav className="sidebar-nav flex flex-col gap-1" aria-label="Main">
      <Link href="/dashboard" onClick={onNavigate} aria-current={home ? "page" : undefined} className={[LINK, "py-2.5", home ? LINK_ACTIVE : LINK_IDLE].join(" ")}>
        <LayoutDashboard className="size-4.5" aria-hidden />
        Dashboard
      </Link>
      {NAV.map((section) => {
        const items = section.items.filter((item) => !item.permission || [item.permission].flat().some((p) => can(p)));
        if (!items.length) return null;
        const open = openGroup === section.title;
        const waiting = items.reduce((sum, item) => sum + (item.count?.(counts) ?? 0), 0);
        return (
          <div key={section.title} className="sidebar-nav-section flex flex-col gap-1">
            <button type="button" aria-expanded={open} onClick={() => setChosen({ on: activeGroup, group: open ? null : section.title })} className={[LINK, "py-2.5", LINK_IDLE].join(" ")}>
              <section.icon className="size-4.5" aria-hidden />
              <span className="flex-1">{section.title}</span>
              {open ? null : <CountBadge count={waiting} />}
              <ChevronDown className={["size-4 opacity-60 transition-transform", open ? "rotate-180" : ""].join(" ")} aria-hidden />
            </button>
            {open ? (
              <ul className="sidebar-nav-pages mb-2 ml-5 flex flex-col gap-0.5 border-l border-sidebar-border pl-2">
                {items.map((item) => {
                  const active = item.href === activeHref;
                  return (
                    <li key={item.href}>
                      <Link href={item.href} onClick={onNavigate} aria-current={active ? "page" : undefined} className={[LINK, "py-2", active ? LINK_ACTIVE : LINK_IDLE].join(" ")}>
                        <span className="flex-1">{item.label}</span>
                        <CountBadge count={item.count?.(counts) ?? 0} />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}

function SidebarBrand() {
  return (
    <Link href="/dashboard" className="sidebar-brand flex items-center gap-2.5 px-3">
      <Image src="/brand/cendol-satay-pin-icon-transparent.png" alt="" width={34} height={34} />
      <span className="sidebar-brand-name font-display text-lg font-black text-coconut lowercase">cendol satay</span>
    </Link>
  );
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  return (
    <Button
      variant="ghost"
      size="icon"
      className="theme-toggle"
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Switch to Light Mode" : "Switch to Dark Mode"}
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      {dark ? <Sun /> : <Moon />}
    </Button>
  );
}

/** Bottom of the sidebar: avatar, name and role open the profile page; the button beside it signs out after a confirmation. */
function SidebarUser({ onNavigate }: { onNavigate?: () => void }) {
  const { user, signOut } = useAuth();
  const confirm = useConfirm();
  const pathname = usePathname();
  if (!user) return null;

  const roleLabel = user.roles?.map((role) => role.label).join(", ") || "Staff";
  const active = pathname.startsWith("/account");

  async function handleSignOut() {
    if (await confirm({ title: "Sign Out?", description: "You'll need your password to come back in.", confirmLabel: "Sign Out" })) {
      await signOut();
    }
  }

  return (
    <div className="sidebar-user mt-auto flex items-center gap-1 border-t border-sidebar-border pt-4">
      <Link
        href="/account/profile"
        onClick={onNavigate}
        title="Open My Profile"
        aria-current={active ? "page" : undefined}
        className={[
          "sidebar-user-link flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-2 transition-colors",
          active ? "is-active bg-sidebar-accent" : "hover:bg-sidebar-accent",
        ].join(" ")}
      >
        <Avatar className="sidebar-user-avatar size-9">
          <AvatarFallback className="bg-marigold-300 text-xs font-bold text-gula-900">{initials(user.name)}</AvatarFallback>
        </Avatar>
        <span className="sidebar-user-text flex min-w-0 flex-col">
          <span className="sidebar-user-name truncate text-sm font-semibold text-sidebar-foreground">{user.name}</span>
          <span className="sidebar-user-role truncate text-xs text-sidebar-foreground/60">{roleLabel}</span>
        </span>
      </Link>
      <IconAction
        icon={LogOut}
        label="Sign Out"
        onClick={handleSignOut}
        className="sidebar-sign-out text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
      />
    </div>
  );
}

function ShellLoading() {
  return (
    <div className="shell-loading flex min-h-dvh">
      <div className="hidden w-64 bg-sidebar lg:block" />
      <div className="flex flex-1 flex-col gap-4 p-8">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-80" />
        <Skeleton className="mt-6 h-64 w-full" />
      </div>
    </div>
  );
}

function NoAccess() {
  const { signOut } = useAuth();
  return (
    <div className="no-access flex min-h-dvh flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="page-title">This Account Can&apos;t Use the Admin Panel</h1>
      <p className="page-description">Ask a super admin to give you a staff role, then sign in again.</p>
      <Button onClick={() => signOut()}>Sign Out</Button>
    </div>
  );
}

/** Wraps every signed-in admin page: checks the sign-in, then draws the sidebar and top bar. */
export function AdminShell({ children }: { children: ReactNode }) {
  const { user, isLoading, hasToken, can, twoFactorSetupRequired, passwordChangeRequired } = useAuth();
  // a new password (then two-step sign-in, when it is mandatory) comes before anything else, on its own page
  const setupPath = setupStepPath({ passwordChangeRequired, twoFactorSetupRequired });
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    if (!isLoading && !hasToken) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [isLoading, hasToken, router, pathname]);

  useEffect(() => {
    if (setupPath) router.replace(setupPath);
  }, [setupPath, router]);

  if (isLoading || !user || setupPath) return <ShellLoading />;
  if (!can("admin.access")) return <NoAccess />;

  return (
    <div className="admin-shell flex min-h-dvh">
      <aside className="admin-sidebar sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-8 overflow-y-auto bg-sidebar px-3 py-6 lg:flex">
        <SidebarBrand />
        <SidebarNav />
        <SidebarUser />
      </aside>
      <div className="admin-body flex min-w-0 flex-1 flex-col">
        <header className="admin-topbar sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b bg-background/90 px-4 backdrop-blur sm:px-6">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="admin-menu-button lg:hidden" aria-label="Open menu">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="admin-mobile-sidebar w-72 border-none bg-sidebar px-3 py-6">
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <div className="admin-mobile-sidebar-inner flex h-full flex-col gap-8">
                <SidebarBrand />
                <SidebarNav onNavigate={closeMenu} />
                <SidebarUser onNavigate={closeMenu} />
              </div>
            </SheetContent>
          </Sheet>
          <div className="admin-topbar-actions ml-auto flex items-center gap-1">
            <ThemeToggle />
          </div>
        </header>
        <main className="admin-main flex w-full max-w-full flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
          <Suspense>{children}</Suspense>
        </main>
      </div>
    </div>
  );
}
