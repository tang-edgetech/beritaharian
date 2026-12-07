"use client";

import { IconAction } from "@/components/icon-action";
import { PageHeader } from "@/components/page-header";
import { SortableList } from "@/components/sortable-list";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { ColorDot, WebsiteTabs } from "@/components/websites/website-bits";
import { useConfirm } from "@/components/confirm-dialog";
import { api } from "@/lib/api";
import { notify } from "@/lib/notify";
import { AVAILABILITY, SECTION_LABELS, templatePayload, useSiteTemplates } from "@/lib/websites";
import type { AdminSiteTemplate, MessageResponse, SiteSchema } from "@cendol/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { Pencil } from "lucide-react";

type TemplateList = { data: AdminSiteTemplate[]; schema: SiteSchema };

/** Website templates: on or off, which plans get them, and the order owners see them in. */
export default function SiteTemplatesPage() {
  const query = useSiteTemplates();
  const queryClient = useQueryClient();
  const confirm = useConfirm();

  function put(next: AdminSiteTemplate) {
    queryClient.setQueryData<TemplateList>(["site-templates"], (old) => (old ? { ...old, data: old.data.map((t) => (t.key === next.key ? next : t)) } : old));
  }

  async function change(t: AdminSiteTemplate, changes: Partial<Pick<AdminSiteTemplate, "is_active" | "is_starter">>) {
    if (changes.is_active === false) {
      const ok = await confirm({
        title: `Turn Off ${t.name}?`,
        description: t.sites_count
          ? `Owners can't pick it any more. The ${t.sites_count === 1 ? "website" : `${t.sites_count} websites`} already using it keep working.`
          : "Owners can't pick it any more.",
        confirmLabel: "Turn Off",
      });
      if (!ok) return;
    }
    try {
      const r = await api.put<MessageResponse & { data: AdminSiteTemplate }>(`admin/directory/site-templates/${t.key}`, templatePayload(t, changes));
      put({ ...r.data, sites_count: t.sites_count });
      notify.success(r.message);
    } catch (error) {
      notify.error(error);
    }
  }

  async function reorder(items: AdminSiteTemplate[]) {
    queryClient.setQueryData<TemplateList>(["site-templates"], (old) => (old ? { ...old, data: items } : old));
    try {
      notify.success((await api.put<MessageResponse>("admin/directory/site-templates/order", { keys: items.map((t) => t.key) })).message);
    } catch (error) {
      notify.error(error);
      await queryClient.invalidateQueries({ queryKey: ["site-templates"] });
    }
  }

  return (
    <>
      <PageHeader
        back="/directory/websites"
        backLabel="Websites"
        title="Website Templates"
        description="Owners pick one of these for their website. Drag to set the order they see them in. Each template's look is built into the public site."
      />
      <WebsiteTabs />
      {query.isPending ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : query.isError ? (
        <p className="text-sm text-destructive">{query.error.message}</p>
      ) : (
        <SortableList
          items={query.data.data}
          getId={(t) => t.key}
          onReorder={reorder}
          handleLabel={(t) => `Move ${t.name}`}
          renderItem={(t) => (
            <div className="site-template-row flex flex-col gap-3 md:flex-row md:items-center">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex flex-wrap items-center gap-2 font-semibold">
                  {t.name}
                  <span className="flex gap-1">
                    {t.colors.map((c) => (
                      <ColorDot key={c} color={c} />
                    ))}
                  </span>
                </span>
                {t.description ? <span className="text-sm text-muted-foreground">{t.description}</span> : null}
                <span className="text-xs text-muted-foreground">
                  {t.sections.length} sections, starting with {t.sections.slice(0, 3).map((s) => SECTION_LABELS[s]).join(", ")} · {t.sites_count ?? 0} {t.sites_count === 1 ? "website" : "websites"}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Select value={t.is_starter ? "starter" : "all"} onValueChange={(v) => change(t, { is_starter: v === "starter" })}>
                  <SelectTrigger className="w-52" aria-label={`Who can use ${t.name}`}>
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
                <label className="flex items-center gap-2 text-sm">
                  <Switch checked={t.is_active} onCheckedChange={(on) => change(t, { is_active: on })} aria-label={`${t.name} is on`} />
                  {t.is_active ? "On" : "Off"}
                </label>
                <IconAction icon={Pencil} label={`Edit ${t.name}`} href={`/directory/websites/templates/${t.key}`} />
              </div>
            </div>
          )}
        />
      )}
      <p className="text-sm text-muted-foreground">
        &ldquo;Plans With Every Template&rdquo; means plans with the &ldquo;Every website template&rdquo; perk switched on (set under Billing › Plans).
      </p>
    </>
  );
}
