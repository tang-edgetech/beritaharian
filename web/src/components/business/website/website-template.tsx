"use client";

import { errorMessage, FormMessage } from "@/components/account/auth-ui";
import { useT, useTitleCase } from "@/i18n/client";
import { useRouter } from "@/i18n/navigation";
import { readerApi } from "@/lib/auth";
import type { OwnerSitePage, SiteColor, SiteSaveInput } from "@cendol/api-client";
import { Check, Lock } from "lucide-react";
import { useState } from "react";
import { buttonClass, PanelSection } from "../sales-bits";
import { COLOR_SWATCH, SECTION_LABELS } from "./site-bits";

/** /website/template: choose the template and its colour. Templates beyond the plan can be tried, but need an upgrade to publish. */
export function WebsiteTemplate({ placeId, page, onSaved }: { placeId: string; page: OwnerSitePage; onSaved: () => void }) {
  const t = useT();
  const tc = useTitleCase();
  const router = useRouter();
  const first = page.templates.find((x) => x.available) ?? page.templates[0];
  const [key, setKey] = useState(page.site?.template ?? first?.key ?? "");
  const template = page.templates.find((x) => x.key === key);
  const [color, setColor] = useState<SiteColor | undefined>(page.site?.color);
  const chosenColor = color && template?.colors.includes(color) ? color : template?.colors[0];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!template) return;
    setBusy(true);
    setError(null);
    try {
      const body: SiteSaveInput = { template: template.key, color: chosenColor };
      await readerApi.put(`me/businesses/${placeId}/site`, body);
      onSaved();
      router.push(`/my-business/${placeId}/website/content`);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <div className="website-template flex flex-col gap-6">
      {error ? <FormMessage>{error}</FormMessage> : null}
      <PanelSection name="website-templates" scope={placeId} title={tc(t("Choose a template"))} lead={t("Each template puts the sections in a different order and look. Your content carries over when you switch.")}>
        <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label={t("Templates")}>
          {page.templates.map((tpl) => {
            const chosen = tpl.key === key;
            return (
              <button
                key={tpl.key}
                type="button"
                role="radio"
                aria-checked={chosen}
                onClick={() => setKey(tpl.key)}
                className={`template-card flex flex-col gap-2 rounded-card border-2 p-4 text-left ${chosen ? "border-pandan-600 bg-pandan-50 dark:bg-pandan-950" : "border-santan-200 hover:border-santan-400 dark:border-santan-800"}`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="font-display text-lg font-black">{tpl.name}</span>
                  {chosen ? (
                    <Check className="size-5 text-pandan-700 dark:text-pandan-300" aria-hidden />
                  ) : tpl.available === false ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-marigold-100 px-2 py-0.5 text-xs font-bold text-marigold-800 dark:bg-gula-800 dark:text-marigold-100">
                      <Lock className="size-3" aria-hidden />
                      {tc(t("Higher plan"))}
                    </span>
                  ) : null}
                </span>
                {tpl.description ? <span className="text-sm text-santan-700 dark:text-santan-300">{tpl.description}</span> : null}
                <span className="flex flex-wrap gap-1">
                  {tpl.sections.slice(0, 5).map((s, i) => (
                    <span key={s} className="rounded-full bg-santan-100 px-2 py-0.5 text-xs dark:bg-santan-900">
                      {i + 1}. {t(SECTION_LABELS[s].label)}
                    </span>
                  ))}
                </span>
                <span className="flex gap-1.5" aria-hidden>
                  {tpl.colors.map((c) => (
                    <span key={c} className={`size-4 rounded-full ring-1 ring-black/10 ${COLOR_SWATCH[c].className}`} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
        {template?.available === false ? <p className="text-sm text-marigold-800 dark:text-marigold-200">{t("You can build with this template now. Publishing it needs a plan with every template.")}</p> : null}
      </PanelSection>

      {template ? (
        <PanelSection name="website-colours" scope={placeId} title={tc(t("Colour"))}>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("Colour")}>
            {template.colors.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={chosenColor === c}
                onClick={() => setColor(c)}
                className={`inline-flex h-10 items-center gap-2 rounded-full border-2 px-3 text-sm font-semibold ${chosenColor === c ? "border-gula-900 dark:border-marigold-400" : "border-santan-200 dark:border-santan-800"}`}
              >
                <span className={`size-5 rounded-full ring-1 ring-black/10 ${COLOR_SWATCH[c].className}`} aria-hidden />
                {tc(t(COLOR_SWATCH[c].label))}
              </button>
            ))}
          </div>
        </PanelSection>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <button type="button" className={buttonClass.primary} disabled={busy || !template} onClick={save}>
          {tc(page.site ? t("Save and edit content") : t("Use this template"))}
        </button>
      </div>
    </div>
  );
}
