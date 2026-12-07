"use client";

import { FormField } from "@/components/form-field";
import { PageHeader } from "@/components/page-header";
import { TranslationFields, translationsFrom, translationsPayload, type TranslatedTexts } from "@/components/translation-fields";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ColorDot } from "@/components/websites/website-bits";
import { api } from "@/lib/api";
import { notify } from "@/lib/notify";
import { AVAILABILITY, COLORS, SECTION_LABELS } from "@/lib/websites";
import { ApiError, type AdminSiteTemplate, type MessageResponse, type SiteColor, type SiteSchema, type SiteSectionKey } from "@cendol/api-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

/** Edit one website template: its name, the sections and colours it offers, and who can use it. */
export default function SiteTemplatePage() {
  const { key } = useParams<{ key: string }>();
  const query = useQuery({
    queryKey: ["site-template", key],
    queryFn: () => api.get<{ data: AdminSiteTemplate; schema: SiteSchema }>(`admin/directory/site-templates/${key}`),
  });

  return (
    <>
      <PageHeader back="/directory/websites/templates" backLabel="Templates" title={query.data ? `${query.data.data.name} Template` : "Template"} description="Changes apply to new websites and to owners' choices from now on; published websites keep their own sections." />
      {query.isPending ? (
        <Skeleton className="h-96 w-full rounded-xl" />
      ) : query.isError ? (
        <p className="text-sm text-destructive">{query.error.message}</p>
      ) : (
        <TemplateForm key={query.data.data.key} template={query.data.data} schema={query.data.schema} />
      )}
    </>
  );
}

function TemplateForm({ template, schema }: { template: AdminSiteTemplate; schema: SiteSchema }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [name, setName] = useState(template.name);
  const [description, setDescription] = useState(template.description ?? "");
  const [translated, setTranslated] = useState<TranslatedTexts>(() => translationsFrom(template.translations));
  // the template's order first, then any section it doesn't offer yet
  const [order] = useState<SiteSectionKey[]>(() => [...template.sections, ...schema.sections.map((s) => s.key).filter((k) => !template.sections.includes(k))]);
  const [sections, setSections] = useState<SiteSectionKey[]>(template.sections);
  const [colors, setColors] = useState<SiteColor[]>(template.colors);
  const [starter, setStarter] = useState(template.is_starter);
  const [active, setActive] = useState(template.is_active);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const toggle = <T,>(list: T[], value: T, on: boolean) => (on ? [...list, value] : list.filter((v) => v !== value));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const r = await api.put<MessageResponse>(`admin/directory/site-templates/${template.key}`, {
        name,
        description: description.trim() || null,
        sections: order.filter((k) => sections.includes(k)),
        // keep the template's own order, so its default colour stays first
        colors: [...new Set([...template.colors, ...schema.colors])].filter((c) => colors.includes(c)),
        is_starter: starter,
        is_active: active,
        translations: translationsPayload(translated),
      });
      notify.success(r.message);
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["site-templates"] }), queryClient.invalidateQueries({ queryKey: ["site-template", template.key] })]);
      router.push("/directory/websites/templates");
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.errors).length) {
        setErrors(Object.fromEntries(Object.entries(error.errors).map(([k, v]) => [k, v[0]])));
      }
      notify.error(error);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="site-template-form flex flex-col gap-6">
      <section className="panel-card flex flex-col gap-4">
        <FormField id="template-name" label="Name" error={errors.name}>
          <Input id="template-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required />
        </FormField>
        <FormField id="template-description" label="Description" hint="Owners see this when choosing." error={errors.description}>
          <Textarea id="template-description" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} rows={2} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="template-availability" label="Who Can Use It">
            <Select value={starter ? "starter" : "all"} onValueChange={(v) => setStarter(v === "starter")}>
              <SelectTrigger id="template-availability">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AVAILABILITY.map((a) => (
                  <SelectItem key={a.value} value={a.value}>
                    {a.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
          <FormField id="template-active" label="Owners Can Pick It">
            <label className="flex h-9 items-center gap-2 text-sm">
              <Switch id="template-active" checked={active} onCheckedChange={setActive} />
              {active ? "On" : "Off"}
            </label>
          </FormField>
        </div>
      </section>

      <section className="panel-card flex flex-col gap-3" aria-labelledby="template-sections-title">
        <div>
          <h2 id="template-sections-title" className="panel-card-title">
            Sections
          </h2>
          <p className="panel-card-description">The sections a new website starts with, in this order. Owners can still switch them on or off.</p>
        </div>
        <ul className="grid gap-2 sm:grid-cols-2">
          {order.map((k) => (
            <li key={k}>
              <label className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
                <Checkbox checked={sections.includes(k)} onCheckedChange={(on) => setSections((s) => toggle(s, k, on === true))} />
                {SECTION_LABELS[k]}
              </label>
            </li>
          ))}
        </ul>
        {errors.sections ? <p className="field-error">{errors.sections}</p> : null}
      </section>

      <section className="panel-card flex flex-col gap-3" aria-labelledby="template-colors-title">
        <div>
          <h2 id="template-colors-title" className="panel-card-title">
            Colours
          </h2>
          <p className="panel-card-description">The colour choices owners get with this template. The template&apos;s first colour is its default.</p>
        </div>
        <ul className="grid gap-2 sm:grid-cols-3">
          {schema.colors.map((c) => (
            <li key={c}>
              <label className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
                <Checkbox checked={colors.includes(c)} onCheckedChange={(on) => setColors((s) => toggle(s, c, on === true))} />
                <ColorDot color={c} />
                {COLORS[c].label}
              </label>
            </li>
          ))}
        </ul>
        {errors.colors ? <p className="field-error">{errors.colors}</p> : null}
      </section>

      <TranslationFields idPrefix="template" value={translated} onChange={setTranslated} english={{ name, description }} errors={errors} descriptionMax={300} />

      <div className="flex gap-2">
        <Button type="submit" disabled={saving}>
          {saving ? <Loader2 className="animate-spin" /> : null}
          Save Template
        </Button>
        <Button type="button" variant="outline" onClick={() => router.push("/directory/websites/templates")}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
