"use client";

import { DataListing, type BulkAction, type ListingColumn, type ListingFilter } from "@/components/data-listing/data-listing";
import { IconAction } from "@/components/icon-action";
import { useReasonDialog } from "@/components/reason-dialog";
import { api } from "@/lib/api";
import { formatRelative } from "@/lib/format";
import { publicSiteUrl, useSiteTemplates } from "@/lib/websites";
import type { AdminSite, MessageResponse, Query } from "@cendol/api-client";
import { CircleCheck, ExternalLink, Pause, Play, ScanSearch, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { ColorDot, SiteStateBadge } from "./website-bits";

export type WebsiteTab = "review" | "live" | "suspended" | "all";

const TAB_STATE: Record<Exclude<WebsiteTab, "all">, string> = { review: "in_review", live: "live", suspended: "suspended" };

/** Business websites for staff. Each tab is its own page; the "All" tab can filter by any state. */
export function WebsiteListing({ tab }: { tab: WebsiteTab }) {
  const templates = useSiteTemplates();
  const [askReason, reasonDialog] = useReasonDialog();

  const extraQuery = useMemo<Query>(() => (tab === "all" ? {} : { "filter[state]": TAB_STATE[tab] }), [tab]);

  const filters = useMemo<ListingFilter[]>(() => {
    const list: ListingFilter[] = [
      { key: "template", label: "Template", type: "select", options: (templates.data?.data ?? []).map((t) => ({ value: t.key, label: t.name })) },
    ];
    if (tab === "all") {
      list.unshift({
        key: "state",
        label: "State",
        type: "select",
        options: [
          { value: "in_review", label: "Waiting for Review" },
          { value: "live", label: "Live" },
          { value: "draft", label: "Draft" },
          { value: "rejected", label: "Sent Back" },
          { value: "suspended", label: "Paused" },
          { value: "custom", label: "Custom Layout" },
        ],
      });
    }
    return list;
  }, [tab, templates.data]);

  const columns = useMemo<ListingColumn<AdminSite>[]>(
    () => [
      {
        id: "business",
        header: "Business",
        hideable: false,
        cell: (s) => (
          <Link href={`/directory/websites/${s.id}`} className="website-cell flex min-w-0 flex-col">
            <span className="font-medium hover:underline">{s.business?.name ?? "Deleted Place"}</span>
            <span className="truncate text-xs text-muted-foreground">{s.path}</span>
          </Link>
        ),
      },
      { id: "state", header: "State", cell: (s) => <SiteStateBadge state={s.state} /> },
      {
        id: "template",
        header: "Template",
        cell: (s) => (
          <span className="inline-flex items-center gap-2 text-sm">
            <ColorDot color={s.color} />
            {templates.data?.data.find((t) => t.key === s.template)?.name ?? s.template}
            {s.is_custom ? <span className="text-xs text-muted-foreground">· Custom</span> : null}
          </span>
        ),
      },
      { id: "plan", header: "Plan", cell: (s) => <span className="text-sm">{s.plan?.name ?? "—"}</span> },
      { id: "sections", header: "Sections", hiddenByDefault: true, cell: (s) => <span className="text-sm tabular-nums">{s.usage.sections} on · {s.usage.pages} pages</span> },
      { id: "submitted_at", header: "Sent", sortKey: "submitted_at", cell: (s) => <span className="text-sm whitespace-nowrap">{s.submitted_at ? formatRelative(s.submitted_at) : "—"}</span> },
      { id: "published_at", header: "Published", sortKey: "published_at", hiddenByDefault: tab === "review", cell: (s) => <span className="text-sm whitespace-nowrap">{s.published_at ? formatRelative(s.published_at) : "—"}</span> },
      { id: "views", header: "Visits", sortKey: "views", hiddenByDefault: tab === "review", cell: (s) => <span className="text-sm tabular-nums">{s.views.toLocaleString()}</span> },
    ],
    [tab, templates.data],
  );

  const bulk = (action: string, extra: Record<string, unknown> = {}) => (ids: string[]) =>
    api.post<MessageResponse>("admin/directory/sites/bulk", { action, ids, ...extra });

  const bulkActions = useMemo<BulkAction[]>(() => {
    const publish: BulkAction = {
      key: "approve",
      label: "Publish",
      icon: CircleCheck,
      confirm: (n) => ({ title: n === 1 ? "Publish this website?" : `Publish ${n} websites?`, description: "The copies waiting for review go live straight away.", confirmLabel: "Publish" }),
      run: bulk("approve"),
    };
    const pause: BulkAction = {
      key: "suspend",
      label: "Pause",
      icon: Pause,
      danger: true,
      run: async (ids) => {
        const note = await askReason({
          title: ids.length === 1 ? "Pause this website?" : `Pause ${ids.length} websites?`,
          description: "They go offline until you bring them back. Owners see your note.",
          label: "Reason (the owners will see this)",
          requiredMessage: "Say why, so the owners know what to fix.",
          confirmLabel: "Pause",
          danger: true,
        });
        return note === null ? { message: "Nothing changed." } : bulk("suspend", { note })(ids);
      },
    };
    const restore: BulkAction = {
      key: "restore",
      label: "Bring Back",
      icon: Play,
      confirm: (n) => ({ title: n === 1 ? "Bring this website back?" : `Bring ${n} websites back?`, description: "They go live again if the plan still includes a website.", confirmLabel: "Bring Back" }),
      run: bulk("restore"),
    };
    const remove: BulkAction = {
      key: "delete",
      label: "Delete",
      icon: Trash2,
      danger: true,
      confirm: (n) => ({ title: n === 1 ? "Delete this website?" : `Delete ${n} websites?`, description: "The website and its drafts are removed. The place listing stays.", confirmLabel: "Delete", danger: true }),
      run: bulk("delete"),
    };
    return { review: [publish, remove], live: [pause, remove], suspended: [restore, remove], all: [publish, pause, restore, remove] }[tab];
  }, [tab, askReason]);

  const empty = {
    review: { title: "Nothing Waiting for Review", description: "When an owner sends their website or changes to it, it shows up here." },
    live: { title: "No Live Websites Yet" },
    suspended: { title: "No Paused Websites" },
    all: { title: "No Websites Yet", description: "Owners start one from My Business › Website on the public site." },
  }[tab];

  return (
    <>
      {reasonDialog}
      <DataListing<AdminSite>
        name={`websites-${tab}`}
        endpoint="admin/directory/sites"
        columns={columns}
        filters={filters}
        extraQuery={extraQuery}
        getRowId={(s) => s.id}
        searchPlaceholder="Search businesses"
        defaultSort={tab === "review" ? "submitted_at" : "-updated_at"}
        empty={empty}
        bulkActions={bulkActions}
        rowActions={(s) => (
          <>
            <IconAction icon={ScanSearch} label={s.state === "in_review" || s.state === "live_update_pending" ? "Open and Review" : "Open"} href={`/directory/websites/${s.id}`} />
            {s.is_online && s.path ? <IconAction icon={ExternalLink} label="Open the Live Website" href={publicSiteUrl(s.path)} /> : null}
          </>
        )}
      />
    </>
  );
}

export const WEBSITE_TAB_TITLES: Record<WebsiteTab, string> = {
  review: "Waiting for review: check each one, then publish it or send it back with a note.",
  live: "Websites readers can visit now.",
  suspended: "Websites you paused. They stay offline until you bring them back.",
  all: "Every website, in any state. Filter by state or template.",
};
