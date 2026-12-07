"use client";

import { errorMessage, fieldErrors, FormMessage } from "@/components/account/auth-ui";
import { useT, useTitleCase } from "@/i18n/client";
import { readerApi } from "@/lib/auth";
import type { OwnerSite, OwnerSitePage, SiteLocale, SitePageKey, SiteSaveInput, SiteSection, SiteSectionData } from "@cendol/api-client";
import { ChevronDown, ChevronUp, ArrowDown, ArrowUp, Save } from "lucide-react";
import { useState } from "react";
import { buttonClass } from "../sales-bits";
import { SectionFields } from "./section-fields";
import { LanguageSwitch, PAGE_LABELS, SECTION_LABELS } from "./site-bits";

/**
 * /website/content: every section of the template, in order. Owners switch sections on or off, move them,
 * put them on pages (when the plan has more than one), and fill them in, in English and optionally Malay and Chinese.
 * Nothing goes online until they send it for review and our team approves it.
 */
export function WebsiteContent({ placeId, page, site, onSaved }: { placeId: string; page: OwnerSitePage; site: OwnerSite; onSaved: () => void }) {
  const t = useT();
  const tc = useTitleCase();
  const [sections, setSections] = useState<SiteSection[]>(site.sections);
  const [locale, setLocale] = useState<SiteLocale>("en");
  const [open, setOpen] = useState<string | null>(site.sections.find((s) => s.on)?.key ?? null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [problems, setProblems] = useState<string[]>(page.problems);
  const { limits } = page;
  const onCount = sections.filter((s) => s.on).length;
  const usedPages = new Set(sections.filter((s) => s.on).map((s) => s.page)).size;
  const canUsePages = site.is_custom || limits.pages > 1 || sections.some((s) => s.page !== "home");
  const over = !site.is_custom && limits.website && onCount > limits.sections;

  function change(index: number, next: Partial<SiteSection>) {
    setSections((list) => list.map((s, i) => (i === index ? { ...s, ...next } : s)));
    setDirty(true);
  }

  function move(index: number, by: -1 | 1) {
    const to = index + by;
    // the welcome banner always stays first
    if (to < 1 || to >= sections.length || index === 0) return;
    setSections((list) => {
      const copy = [...list];
      [copy[index], copy[to]] = [copy[to], copy[index]];
      return copy;
    });
    setDirty(true);
  }

  async function save() {
    setBusy(true);
    setErrors({});
    setMessage(null);
    try {
      const body: SiteSaveInput = { template: site.template, color: site.color, sections };
      const r = await readerApi.put<{ message: string; problems: string[]; data: OwnerSite }>(`me/businesses/${placeId}/site`, body);
      setSections(r.data.sections);
      setProblems(r.problems);
      setDirty(false);
      setMessage({ tone: "success", text: r.message });
      onSaved();
    } catch (e) {
      const found = fieldErrors(e);
      setErrors(found);
      setMessage({ tone: "error", text: errorMessage(e) });
      // open the first section with a problem
      const first = Object.keys(found)[0]?.match(/^sections\.(\d+)\./);
      if (first) setOpen(sections[Number(first[1])]?.key ?? null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="website-content flex flex-col gap-5">
      <div className="flex flex-col gap-3 rounded-card border border-santan-200 p-4 dark:border-santan-800">
        <LanguageSwitch value={locale} onChange={setLocale} />
        <p className={`text-sm ${over ? "font-bold text-red-700 dark:text-red-400" : "text-santan-600 dark:text-santan-300"}`}>
          {site.is_custom
            ? t("{count} sections switched on. Your custom layout has no section limit.", { count: onCount })
            : limits.website
              ? t("{count} of {max} sections switched on, on {pages}.", { count: onCount, max: limits.sections, pages: usedPages === 1 ? t("one page") : t("{count} pages", { count: usedPages }) })
              : t("{count} sections switched on.", { count: onCount })}
        </p>
      </div>

      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}
      {problems.length && !dirty ? (
        <div className="rounded-xl bg-marigold-50 px-4 py-3 text-sm dark:bg-gula-900">
          <p className="font-bold">{t("Before you send it for review:")}</p>
          <ul className="mt-1 list-disc pl-5">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <ol className="website-sections flex flex-col gap-3">
        {sections.map((section, index) => {
          const info = SECTION_LABELS[section.key];
          const expanded = open === section.key;
          const bodyId = `site-section-${section.key}`;
          const hasError = Object.keys(errors).some((k) => k.startsWith(`sections.${index}.`));
          return (
            <li key={section.key} className={`site-section-card rounded-card border ${hasError ? "border-red-400" : section.on ? "border-santan-300 dark:border-santan-700" : "border-dashed border-santan-200 dark:border-santan-800"}`}>
              <div className="flex flex-wrap items-center gap-3 p-3 sm:p-4">
                <label className="inline-flex cursor-pointer items-center gap-2" title={section.on ? t("Switch this section off") : t("Switch this section on")}>
                  <input type="checkbox" className="size-5 accent-pandan-600" checked={section.on} onChange={(e) => change(index, { on: e.target.checked })} />
                  <span className="sr-only">{section.on ? t("Shown on the website") : t("Hidden from the website")}</span>
                </label>
                <button type="button" onClick={() => setOpen(expanded ? null : section.key)} aria-expanded={expanded} aria-controls={bodyId} className="flex min-w-0 flex-1 flex-col items-start text-left">
                  <span className={`font-bold ${section.on ? "" : "text-santan-500"}`}>{tc(t(info.label))}</span>
                  <span className="text-xs text-santan-500">{t(info.hint)}</span>
                </button>
                {canUsePages && section.key !== "hero" ? (
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold">
                    <span className="sr-only sm:not-sr-only">{t("Page")}</span>
                    <select
                      value={section.page}
                      onChange={(e) => change(index, { page: e.target.value as SitePageKey })}
                      className="h-9 rounded-full border border-santan-300 bg-white px-2 text-sm dark:border-santan-700 dark:bg-santan-950"
                    >
                      {page.schema.pages.map((p) => (
                        <option key={p} value={p}>
                          {tc(t(PAGE_LABELS[p]))}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
                <span className="flex items-center gap-1">
                  <IconButton label={t("Move up")} disabled={index <= 1} onClick={() => move(index, -1)}>
                    <ArrowUp className="size-4" aria-hidden />
                  </IconButton>
                  <IconButton label={t("Move down")} disabled={index === 0 || index === sections.length - 1} onClick={() => move(index, 1)}>
                    <ArrowDown className="size-4" aria-hidden />
                  </IconButton>
                  <IconButton label={expanded ? t("Close") : t("Edit")} onClick={() => setOpen(expanded ? null : section.key)}>
                    {expanded ? <ChevronUp className="size-4" aria-hidden /> : <ChevronDown className="size-4" aria-hidden />}
                  </IconButton>
                </span>
              </div>
              {expanded ? (
                <div id={bodyId} className="border-t border-santan-200 p-3 sm:p-4 dark:border-santan-800">
                  <SectionFields
                    placeId={placeId}
                    sectionKey={section.key}
                    index={index}
                    data={section.data}
                    locale={locale}
                    page={page}
                    errors={errors}
                    onChange={(data: SiteSectionData) => change(index, { data })}
                  />
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>

      <div className="website-save sticky bottom-20 z-10 flex flex-wrap items-center gap-3 rounded-card border border-santan-200 bg-white/95 p-3 shadow-md backdrop-blur lg:bottom-4 dark:border-santan-800 dark:bg-santan-950/95">
        <button type="button" className={buttonClass.primary} disabled={busy} onClick={save}>
          <Save className="size-4" aria-hidden />
          {tc(t("Save draft"))}
        </button>
        <span className="text-sm text-santan-600 dark:text-santan-300">{dirty ? t("You have changes that aren't saved yet.") : t("Saved drafts stay private until our team approves them.")}</span>
      </div>
    </div>
  );
}

function IconButton({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-9 items-center justify-center rounded-full border border-santan-200 hover:bg-santan-100 disabled:opacity-30 dark:border-santan-700 dark:hover:bg-santan-800"
    >
      {children}
    </button>
  );
}
