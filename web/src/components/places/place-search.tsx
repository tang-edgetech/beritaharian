"use client";

import type { PlaceSuggestions, Sector, SectorRef } from "@cendol/api-client";
import { Loader2, Search } from "lucide-react";
import Link from "@/components/site/link";
import { useLang, useT } from "@/i18n/client";
import { useRouter } from "@/i18n/navigation";
import { businessHref, categoryHref } from "@/lib/place-links";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { SectorIcon } from "./place-bits";
import { toneFor } from "../news/category-tone";

const API = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1"
).replace(/\/$/, "");

type Option = {
  key: string;
  href: string;
  label: string;
  hint: string | null;
  icon: string;
  tone: SectorRef["color"] | undefined;
};

/**
 * "What are you looking for?": the search box for businesses and sights. As someone types, matching categories (Plumber,
 * Bakery, in any language) and places drop down under it; Enter without choosing searches names and descriptions.
 */
export function PlaceSearch({
  value,
  onChange,
  onSearch,
  pending,
  onColor = false,
}: {
  value: string;
  onChange: (value: string) => void;
  onSearch: (q: string) => void;
  pending?: boolean;
  /** on a coloured panel: a white box with dark words and a yellow button, in the dark theme too */
  onColor?: boolean;
}) {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  const listId = useId();
  const [suggestions, setSuggestions] = useState<{
    q: string;
    data: PlaceSuggestions;
  } | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const boxRef = useRef<HTMLDivElement>(null);
  const q = value.trim();

  // a short pause after typing before asking, so each key press doesn't send a request
  useEffect(() => {
    if (q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`${API}/public/places/suggest?q=${encodeURIComponent(q)}`, {
        headers: { Accept: "application/json", "X-Locale": lang },
        signal: controller.signal,
      })
        .then((r) =>
          r.ok ? (r.json() as Promise<{ data: PlaceSuggestions }>) : null,
        )
        .then((body) => {
          if (body) setSuggestions({ q, data: body.data });
        })
        .catch(() => undefined);
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, lang]);

  // close when clicking anywhere else
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const current =
    q.length >= 2 && suggestions?.q === q ? suggestions.data : null;
  const loading = q.length >= 2 && suggestions?.q !== q;
  const options: Option[] = current
    ? [
        ...current.categories.map((c) => ({
          key: `c-${c.slug}`,
          href: categoryHref(c),
          label: c.name,
          hint: c.parent ? c.parent.name : t("Category"),
          icon: c.icon,
          tone: c.color,
        })),
        ...current.places.map((p) => ({
          key: `p-${p.slug}`,
          href: businessHref(p.slug),
          label: p.name,
          hint: [p.sector?.name, p.area].filter(Boolean).join(" · ") || null,
          icon: p.sector?.icon ?? "store",
          tone: p.sector?.color,
        })),
      ]
    : [];
  const showList = open && q.length >= 2;

  function submit(event: FormEvent) {
    event.preventDefault();
    setOpen(false);
    const chosen = options[active];
    if (chosen) router.push(chosen.href);
    else onSearch(q);
  }

  function keys(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      if (!options.length) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      // -1 is the typed text itself; going past either end comes back to it
      setActive((i) => {
        const next = i + step;
        return next >= options.length
          ? -1
          : next < -1
            ? options.length - 1
            : next;
      });
    } else if (event.key === "Escape") {
      setOpen(false);
      setActive(-1);
    }
  }

  const categoryCount = current?.categories.length ?? 0;

  return (
    <form className="places-search flex gap-2" role="search" onSubmit={submit}>
      <label htmlFor="places-query" className="sr-only">
        {t("What are you looking for?")}
      </label>
      <div ref={boxRef} className="places-search-box relative flex-1">
        <Search
          className={`pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 ${onColor ? "text-santan-600" : "text-santan-400"}`}
          aria-hidden
        />
        <input
          id="places-query"
          type="search"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            active >= 0 && options[active] ? `${listId}-${active}` : undefined
          }
          autoComplete="off"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={keys}
          placeholder={t("Plumber, bakery, cafe, a name…")}
          className={`w-full rounded-full border pr-4 pl-10 outline-none focus:ring-2 ${onColor ? "h-12 border-white bg-white text-gula-900 placeholder:text-santan-600 focus:border-marigold-400 focus:ring-marigold-400" : "h-11 border-santan-300 bg-white focus:border-pandan-500 focus:ring-pandan-200 dark:border-santan-700 dark:bg-santan-950"}`}
        />
        {showList ? (
          <div className="places-suggestions absolute text-gula-900 dark:text-coconut inset-x-0 top-full z-30 mt-1.5 overflow-hidden rounded-2xl border border-santan-200 bg-white shadow-lg dark:border-santan-700 dark:bg-santan-950">
            {loading && !options.length ? (
              <p className="flex items-center gap-2 px-4 py-3 text-sm text-santan-500">
                <Loader2 className="size-4 animate-spin" aria-hidden />
                {t("Looking…")}
              </p>
            ) : !options.length ? (
              <p className="px-4 py-3 text-sm text-santan-500">
                {t(
                  "No category or business by that name. Press Enter to search every description.",
                )}
              </p>
            ) : (
              <ul
                id={listId}
                role="listbox"
                aria-label={t("Suggestions")}
                className="max-h-80 overflow-y-auto py-1"
              >
                {options.map((option, i) => (
                  <li key={option.key} role="presentation">
                    {i === 0 && categoryCount ? (
                      <p className="px-4 pt-2 pb-1 text-xs font-bold tracking-wide text-santan-500 uppercase">
                        {t("Categories")}
                      </p>
                    ) : null}
                    {i === categoryCount && current?.places.length ? (
                      <p className="px-4 pt-2 pb-1 text-xs font-bold tracking-wide text-santan-500 uppercase">
                        {t("Businesses and sights")}
                      </p>
                    ) : null}
                    <Link
                      id={`${listId}-${i}`}
                      role="option"
                      aria-selected={i === active}
                      href={option.href}
                      onClick={() => setOpen(false)}
                      onPointerEnter={() => setActive(i)}
                      className={`suggestion-option flex items-center gap-3 px-4 py-2 ${i === active ? "is-active bg-santan-100 dark:bg-santan-800" : ""}`}
                    >
                      <span
                        className={`grid size-8 shrink-0 place-items-center rounded-full ${toneFor(option.tone ?? "pandan").chip}`}
                        aria-hidden
                      >
                        <SectorIcon icon={option.icon} className="size-4" />
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate font-bold">
                          {option.label}
                        </span>
                        {option.hint ? (
                          <span className="truncate text-xs text-santan-500">
                            {option.hint}
                          </span>
                        ) : null}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </div>
      <button
        type="submit"
        disabled={pending}
        className={`inline-flex items-center rounded-full px-5 font-bold disabled:opacity-70 ${onColor ? "h-12 bg-marigold-400 text-gula-900 hover:bg-marigold-300" : "h-11 bg-gula-900 text-coconut hover:bg-gula-800 dark:bg-marigold-400 dark:text-gula-900"}`}
      >
        {t("Search")}
      </button>
    </form>
  );
}

/** The yellow-pages index under the search box: the categories people look for most, 2 to a row on a phone, 4 or 5 on a computer. */
export function QuickPicks({ picks }: { picks: Sector[] }) {
  const t = useT();
  if (!picks.length) return null;
  return (
    <nav
      className="quick-picks flex flex-col gap-2"
      aria-label={t("Popular searches")}
    >
      <h2 className="text-sm font-bold text-santan-600 dark:text-santan-300">
        {t("Popular searches")}
      </h2>
      <ul
        className={`grid grid-cols-2 gap-2 sm:grid-cols-4 ${picks.length % 5 === 0 ? "lg:grid-cols-5" : ""}`}
      >
        {picks.map((s) => (
          <li key={s.slug}>
            <Link
              href={categoryHref(s)}
              className="quick-pick flex h-full items-center gap-2.5 rounded-2xl border border-santan-200 bg-white p-2.5 font-bold hover:border-pandan-500 hover:bg-santan-50 dark:border-santan-800 dark:bg-santan-950 dark:hover:bg-santan-900"
            >
              <span
                className={`grid size-9 shrink-0 place-items-center rounded-full ${toneFor(s.color).chip}`}
                aria-hidden
              >
                <SectorIcon icon={s.icon} className="size-4" />
              </span>
              <span className="min-w-0 text-sm leading-tight">{s.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
