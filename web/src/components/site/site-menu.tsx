"use client";

import Link from "@/components/site/link";
import { localePath } from "@/i18n/config";
import { useLang, useT, useTitleCase } from "@/i18n/client";
import { usePathname } from "@/i18n/navigation";
import { useReader } from "@/lib/auth";
import { LEGAL_LINKS } from "@/lib/legal-links";
import { msg } from "@/i18n/translate";
import {
  Briefcase,
  CalendarDays,
  ChevronDown,
  Info,
  Map as MapIcon,
  Menu,
  Newspaper,
  Plus,
  Search,
  Siren,
  Store,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

export interface MenuSection {
  name: string;
  href: string;
}

interface Item {
  href: string;
  label: string;
  icon?: LucideIcon;
}

/** News sections shown in the desktop row before the rest go under "More". */
const DESKTOP_SECTIONS = 4;

/** The five doors of the site, each answering one question: what happened, is it safe, who can help, what's on, what's near. */
const DOORS: Item[] = [
  { href: "/news", label: msg("News"), icon: Newspaper },
  { href: "/alerts", label: msg("Alerts"), icon: Siren },
  { href: "/business", label: msg("Businesses"), icon: Store },
  { href: "/events", label: msg("Events"), icon: CalendarDays },
  { href: "/map", label: msg("Map"), icon: MapIcon },
];

/** The news sections without the ones that already have a door of their own (Business, Events). */
const newsSections = (sections: MenuSection[]) => sections.filter((s) => !DOORS.some((d) => d.href === s.href));

const isHere = (path: string, href: string) => (href === "/" ? path === href : path === href || path.startsWith(`${href}/`));

/**
 * Phones and tablets: a menu button that slides a sidebar in from the left, with groups that fold open.
 * Built on <dialog>, so the page behind can't be reached, Escape closes it and focus comes back to the button.
 * `languages` is the language switcher, passed in from the server header.
 */
export function MobileMenu({ sections, languages }: { sections: MenuSection[]; languages?: ReactNode }) {
  const t = useT();
  const tc = useTitleCase();
  const reader = useReader();
  const lang = useLang();
  const path = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);

  // a link inside was followed: close (the page changes behind it)
  useEffect(() => {
    dialog.current?.close();
  }, [path]);

  const open = () => dialog.current?.showModal();
  const close = () => dialog.current?.close();

  const row = (item: Item) => {
    const Icon = item.icon;
    const here = isHere(path, item.href);
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          onClick={close}
          aria-current={here ? "page" : undefined}
          className={`menu-link flex min-h-11 items-center gap-3 rounded-lg px-3 text-[0.95rem] font-semibold ${
            here ? "is-current bg-pandan-50 text-pandan-800 dark:bg-pandan-950 dark:text-pandan-200" : "text-gula-900 hover:bg-santan-100 dark:text-coconut dark:hover:bg-santan-800"
          }`}
        >
          {Icon ? <Icon className="size-5 shrink-0 text-santan-500" aria-hidden /> : <span className="size-5 shrink-0" aria-hidden />}
          {item.label}
        </Link>
      </li>
    );
  };

  const group = (title: string, items: Item[], startOpen = false) => (
    <details className="menu-group group border-b border-santan-200 py-1 dark:border-santan-800" open={startOpen || items.some((i) => isHere(path, i.href))}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between rounded-lg px-3 font-display text-base font-black text-gula-900 hover:bg-santan-100 dark:text-coconut dark:hover:bg-santan-800 [&::-webkit-details-marker]:hidden">
        {tc(title)}
        <ChevronDown className="size-5 text-santan-500 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
      </summary>
      <ul className="flex flex-col gap-0.5 pb-2">{items.map(row)}</ul>
    </details>
  );

  return (
    <>
      <button
        type="button"
        onClick={open}
        title={tc(t("Menu"))}
        aria-label={t("Open the menu")}
        aria-haspopup="dialog"
        className="menu-button -ml-2 inline-flex size-10 shrink-0 items-center justify-center rounded-full text-gula-900 hover:bg-santan-100 lg:hidden dark:text-coconut dark:hover:bg-santan-800"
      >
        <Menu className="size-6" aria-hidden />
      </button>

      <dialog
        ref={dialog}
        aria-label={t("Menu")}
        onClick={(e) => {
          // a tap on the dimmed backdrop (outside the panel) closes it
          if (e.target === e.currentTarget) close();
        }}
        className="site-menu fixed inset-y-0 right-auto left-0 m-0 h-dvh max-h-none w-[min(22rem,88vw)] max-w-none -translate-x-full bg-santan-50 p-0 text-gula-900 shadow-2xl transition-transform duration-200 backdrop:bg-black/50 open:translate-x-0 motion-reduce:transition-none starting:open:-translate-x-full lg:hidden dark:bg-santan-950 dark:text-coconut"
      >
        <div className="flex h-full flex-col">
          <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-santan-200 px-4 dark:border-santan-800">
            <span className="font-display text-lg font-black">{tc(t("Menu"))}</span>
            <div className="flex items-center gap-1">
              {languages}
              <button
                type="button"
                onClick={close}
                title={tc(t("Close"))}
                aria-label={t("Close the menu")}
                className="inline-flex size-10 items-center justify-center rounded-full hover:bg-santan-100 dark:hover:bg-santan-800"
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain px-3 pt-3 pb-8">
            <form action={localePath(lang, "/search")} className="relative mb-2" role="search" onSubmit={close}>
              <label htmlFor="menu-search" className="sr-only">
                {t("Search the news")}
              </label>
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-santan-500" aria-hidden />
              <input
                id="menu-search"
                name="q"
                type="search"
                placeholder={t("Search Melaka news")}
                className="h-11 w-full rounded-full border border-santan-300 bg-white pr-4 pl-9 text-base outline-none focus:border-pandan-500 focus:ring-2 focus:ring-pandan-200 dark:border-santan-700 dark:bg-santan-900"
              />
            </form>

            <ul className="menu-doors flex flex-col gap-0.5 border-b border-santan-200 pb-2 dark:border-santan-800">
              {[...DOORS, { href: "/report", label: msg("Report something"), icon: Plus }].map((i) => row({ ...i, label: tc(t(i.label)) }))}
            </ul>
            {group(
              t("News sections"),
              newsSections(sections).map((s) => ({ href: s.href, label: s.name })),
            )}
            {group(
              t("Your account"),
              reader
                ? [
                    { href: "/account", label: tc(t("My account")), icon: UserRound },
                    { href: "/my-business", label: tc(t("My business")), icon: Briefcase },
                  ]
                : [
                    { href: "/login", label: tc(t("Sign in")), icon: UserRound },
                    { href: "/register", label: tc(t("Create an account")), icon: Plus },
                  ],
            )}
            {group(
              t("About"),
              LEGAL_LINKS.map((l) => ({ href: l.href, label: tc(t(l.label)), icon: Info })),
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}

/**
 * Wide screens: one short row (News, Alerts, Businesses, Events, Map, then the first few news sections) and a "More" menu for the rest,
 * so nothing scrolls sideways.
 */
export function DesktopNav({ sections }: { sections: MenuSection[] }) {
  const t = useT();
  const tc = useTitleCase();
  const path = usePathname();
  // the page the menu was opened on: following a link closes it
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const setOpen = (value: boolean) => setOpenOn(value ? path : null);
  const box = useRef<HTMLLIElement>(null);
  const own = newsSections(sections);
  const shown = own.slice(0, DESKTOP_SECTIONS);
  const more = own.slice(DESKTOP_SECTIONS);

  // close when clicking elsewhere or pressing Escape
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpenOn(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenOn(null);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const link = (href: string, label: ReactNode, extra = "") => {
    const here = isHere(path, href);
    return (
      <Link
        href={href}
        aria-current={here ? "page" : undefined}
        className={`section-nav-link inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-semibold whitespace-nowrap ${
          here ? "is-current bg-gula-900 text-coconut dark:bg-coconut dark:text-gula-900" : `hover:bg-santan-100 dark:hover:bg-santan-800 ${extra || "text-santan-700 hover:text-gula-900 dark:text-santan-300 dark:hover:text-coconut"}`
        }`}
      >
        {label}
      </Link>
    );
  };

  return (
    <nav className="section-nav hidden border-t border-santan-200/70 lg:block dark:border-santan-800" aria-label={t("Sections")}>
      <ul className="site-container flex h-11 items-center gap-1">
        {DOORS.map((door, i) => (
          <li key={door.href} className={i === 0 ? "-ml-3" : ""}>
            {door.href === "/alerts"
              ? link(
                  door.href,
                  <>
                    <Siren className="size-4" aria-hidden />
                    {tc(t(door.label))}
                  </>,
                  "text-satay-700 dark:text-satay-400",
                )
              : link(door.href, tc(t(door.label)), "font-bold text-gula-900 dark:text-coconut")}
          </li>
        ))}
        <li className="mx-1 h-5 w-px bg-santan-300 dark:bg-santan-700" aria-hidden />
        {shown.map((s) => (
          <li key={s.href}>{link(s.href, s.name)}</li>
        ))}
        {more.length ? (
          <li ref={box} className="relative ml-auto">
            <button
              type="button"
              onClick={() => setOpen(!open)}
              aria-expanded={open}
              aria-controls="more-sections"
              className="inline-flex h-8 items-center gap-1 rounded-full px-3 text-sm font-semibold text-santan-700 hover:bg-santan-100 hover:text-gula-900 dark:text-santan-300 dark:hover:bg-santan-800 dark:hover:text-coconut"
            >
              {tc(t("More"))}
              <ChevronDown className={`size-4 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
            </button>
            {open ? (
              <div
                id="more-sections"
                className="absolute top-full right-0 z-50 mt-2 grid w-[28rem] grid-cols-2 gap-1 rounded-card border border-santan-200 bg-white p-3 shadow-xl dark:border-santan-700 dark:bg-santan-900"
              >
                <p className="col-span-2 px-2 pb-1 text-xs font-bold tracking-wide text-santan-500 uppercase">{tc(t("More sections"))}</p>
                {more.map((s) => (
                  <Link key={s.href} href={s.href} className="rounded-lg px-2 py-2 text-sm font-semibold text-gula-900 hover:bg-santan-100 dark:text-coconut dark:hover:bg-santan-800">
                    {s.name}
                  </Link>
                ))}
                <Link href="/report" className="col-span-2 mt-1 inline-flex items-center gap-2 rounded-lg border-t border-santan-200 px-2 pt-3 pb-2 text-sm font-bold text-satay-700 hover:bg-santan-100 dark:border-santan-700 dark:text-satay-400 dark:hover:bg-santan-800">
                  <Plus className="size-4" aria-hidden />
                  {tc(t("Report something"))}
                </Link>
              </div>
            ) : null}
          </li>
        ) : null}
      </ul>
    </nav>
  );
}
