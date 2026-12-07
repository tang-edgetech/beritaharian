"use client";

import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import type { FeaturableBusiness } from "@cendol/api-client";
import { Loader2, Store, X } from "lucide-react";
import { useEffect, useId, useState } from "react";

export interface PickedBusiness {
  slug: string;
  name: string;
}

/**
 * Search the directory and add the businesses a story features (an opening, an anniversary, a promotion).
 * Up to `max`, in the order added; each shows on the story with a link to its page.
 */
export function BusinessPicker({ id, value, onChange, max = 6, disabled }: { id: string; value: PickedBusiness[]; onChange: (next: PickedBusiness[]) => void; max?: number; disabled?: boolean }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ q: string; data: FeaturableBusiness[] } | null>(null);
  const [open, setOpen] = useState(false);
  const listId = useId();
  const term = q.trim();

  // a short pause after typing before asking
  useEffect(() => {
    if (term.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      api
        .get<{ data: FeaturableBusiness[] }>(`admin/news/businesses?q=${encodeURIComponent(term)}`)
        .then((r) => !cancelled && setFound({ q: term, data: r.data }))
        .catch(() => !cancelled && setFound({ q: term, data: [] }));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [term]);

  const results = term.length >= 2 && found?.q === term ? found.data.filter((b) => !value.some((v) => v.slug === b.slug)) : [];
  const loading = term.length >= 2 && found?.q !== term;
  const full = value.length >= max;

  function add(b: FeaturableBusiness) {
    onChange([...value, { slug: b.slug, name: b.name }]);
    setQ("");
    setOpen(false);
  }

  return (
    <div className="business-picker flex flex-col gap-2">
      {value.length ? (
        <ul className="flex flex-wrap gap-1.5">
          {value.map((b) => (
            <li key={b.slug} className="business-chip inline-flex items-center gap-1 rounded-full bg-marigold-100 py-0.5 pr-1 pl-2.5 text-xs font-medium text-gula-900 dark:bg-gula-800 dark:text-marigold-100">
              <Store className="size-3" aria-hidden />
              {b.name}
              <button
                type="button"
                disabled={disabled}
                className="inline-flex size-4 items-center justify-center rounded-full hover:bg-marigold-200 dark:hover:bg-gula-700"
                aria-label={`Remove ${b.name}`}
                title="Remove"
                onClick={() => onChange(value.filter((v) => v.slug !== b.slug))}
              >
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="relative">
        <Input
          id={id}
          value={q}
          disabled={disabled || full}
          placeholder={full ? `Up to ${max} businesses` : "Search by name, e.g. Bess Kopitiam"}
          autoComplete="off"
          role="combobox"
          aria-expanded={open && term.length >= 2}
          aria-controls={listId}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (results[0]) add(results[0]);
            } else if (e.key === "Escape") setOpen(false);
          }}
        />
        {open && term.length >= 2 ? (
          <ul id={listId} role="listbox" className="absolute top-full right-0 left-0 z-20 mt-1 max-h-64 overflow-y-auto rounded-md border bg-popover p-1 shadow-md">
            {loading ? (
              <li className="flex items-center gap-2 px-2 py-1.5 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden /> Searching…
              </li>
            ) : results.length ? (
              results.map((b) => (
                <li key={b.slug} role="option" aria-selected={false}>
                  <button type="button" className="flex w-full flex-col items-start rounded px-2 py-1.5 text-left hover:bg-accent" onMouseDown={(e) => e.preventDefault()} onClick={() => add(b)}>
                    <span className="text-sm font-medium">{b.name}</span>
                    <span className="text-xs text-muted-foreground">{[b.sector, b.area].filter(Boolean).join(" · ") || b.slug}</span>
                  </button>
                </li>
              ))
            ) : (
              <li className="px-2 py-1.5 text-sm text-muted-foreground">No business matches “{term}”.</li>
            )}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
