"use client";

import { useConfirm } from "@/components/confirm-dialog";
import { DataListing, type BulkAction, type ListingColumn, type ListingFilter } from "@/components/data-listing/data-listing";
import { IconAction } from "@/components/icon-action";
import { RouteTabs } from "@/components/route-tabs";
import { StatusBadge } from "@/components/status-badge";
import { api } from "@/lib/api";
import { formatRelative } from "@/lib/format";
import { notify } from "@/lib/notify";
import { PARTNER_STATUS, SUBMISSION_STATE, scopeLabel } from "@/lib/partners";
import type { AdminPartner, AdminPartnerSubmission, MessageResponse } from "@cendol/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { ExternalLink, FileText, Pause, Pencil, Play } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";

export function PartnerTabs() {
  return (
    <RouteTabs
      label="Partners"
      tabs={[
        { href: "/partners", label: "All Partners" },
        { href: "/partners/incoming", label: "Incoming Stories" },
      ]}
    />
  );
}

const setStatus = (action: "suspend" | "activate") => async (ids: string[]) => {
  for (const id of ids) await api.post<MessageResponse>(`admin/partners/${id}/status`, { action });
  return { message: action === "suspend" ? `Access paused for ${ids.length} ${ids.length === 1 ? "partner" : "partners"}.` : `Access switched on for ${ids.length} ${ids.length === 1 ? "partner" : "partners"}.` };
};

/** Every partner, what they may do, from where, and when they last called. */
export function PartnerListing() {
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  async function toggle(p: AdminPartner) {
    const pausing = p.status === "active";
    if (pausing) {
      const ok = await confirm({ title: `Pause access for ${p.name}?`, description: "Their keys stop working straight away, and webhooks stop. Switch it back on any time.", confirmLabel: "Pause Access", danger: true });
      if (!ok) return;
    }
    try {
      notify.success((await api.post<MessageResponse>(`admin/partners/${p.id}/status`, { action: pausing ? "suspend" : "activate" })).message);
      await queryClient.invalidateQueries({ queryKey: ["listing"] });
    } catch (error) {
      notify.error(error);
    }
  }

  const filters = useMemo<ListingFilter[]>(() => [{ key: "status", label: "Status", type: "select", options: Object.entries(PARTNER_STATUS).map(([value, s]) => ({ value, label: s.label })) }], []);

  const columns = useMemo<ListingColumn<AdminPartner>[]>(
    () => [
      {
        id: "partner",
        header: "Partner",
        sortKey: "name",
        hideable: false,
        cell: (p) => (
          <Link href={`/partners/${p.id}/details`} className="partner-cell flex min-w-0 flex-col">
            <span className="truncate font-medium hover:underline">{p.name}</span>
            {p.website ? <span className="truncate text-xs text-muted-foreground">{p.website.replace(/^https?:\/\//, "")}</span> : null}
          </Link>
        ),
      },
      { id: "status", header: "Status", cell: (p) => <StatusBadge tone={PARTNER_STATUS[p.status].tone}>{PARTNER_STATUS[p.status].label}</StatusBadge> },
      {
        id: "scopes",
        header: "Can",
        cell: (p) => (
          <span className="flex flex-wrap gap-1">
            {p.scopes.length ? p.scopes.map((s) => <StatusBadge key={s} tone="neutral">{scopeLabel(s)}</StatusBadge>) : <span className="text-sm text-muted-foreground">Nothing yet</span>}
          </span>
        ),
      },
      {
        id: "ips",
        header: "Allowed IPs",
        cell: (p) =>
          p.allowed_ips.length ? (
            <span className="text-sm tabular-nums" title={p.allowed_ips.join(", ")}>
              {p.allowed_ips[0]}
              {p.allowed_ips.length > 1 ? ` +${p.allowed_ips.length - 1}` : ""}
            </span>
          ) : (
            <StatusBadge tone="warning">None: No Access</StatusBadge>
          ),
      },
      { id: "keys", header: "Keys", cell: (p) => <span className="text-sm tabular-nums">{p.active_keys}</span> },
      {
        id: "feed",
        header: "Feed",
        hiddenByDefault: true,
        cell: (p) => (p.feed_enabled ? <StatusBadge tone={p.feed_error ? "danger" : "good"}>{p.feed_error ? "Problem" : "Hourly"}</StatusBadge> : <span className="text-sm text-muted-foreground">–</span>),
      },
      { id: "last_call", header: "Last Call", cell: (p) => <span className="text-sm whitespace-nowrap">{p.last_call_at ? formatRelative(p.last_call_at) : "Never"}</span> },
      { id: "created", header: "Added", sortKey: "created_at", hiddenByDefault: true, cell: (p) => <span className="text-sm whitespace-nowrap">{formatRelative(p.created_at)}</span> },
    ],
    [],
  );

  const bulkActions: BulkAction[] = [
    { key: "activate", label: "Switch On", icon: Play, run: setStatus("activate") },
    {
      key: "suspend",
      label: "Pause Access",
      icon: Pause,
      danger: true,
      confirm: (n) => ({ title: `Pause access for ${n} ${n === 1 ? "partner" : "partners"}?`, description: "Their keys stop working straight away. Switch them back on any time.", confirmLabel: "Pause Access", danger: true }),
      run: setStatus("suspend"),
    },
  ];

  return (
    <DataListing<AdminPartner>
      name="partners"
      endpoint="admin/partners"
      columns={columns}
      filters={filters}
      getRowId={(p) => p.id}
      searchPlaceholder="Search names and websites"
      defaultSort="name"
      bulkActions={bulkActions}
      empty={{ title: "No Partners Yet", description: "Add a news platform or other service that should read our news or send us stories." }}
      rowActions={(p) => (
        <>
          <IconAction icon={p.status === "active" ? Pause : Play} label={p.status === "active" ? "Pause Access" : "Switch On"} onClick={() => toggle(p)} />
          <IconAction icon={Pencil} label="Open" href={`/partners/${p.id}/details`} />
        </>
      )}
    />
  );
}

/** Stories partners sent us (through the API or their feed), from every partner or one. */
export function SubmissionListing({ partnerId, name = "partner-submissions" }: { partnerId?: string; name?: string }) {
  const filters = useMemo<ListingFilter[]>(
    () => [
      { key: "via", label: "Came By", type: "select", options: [{ value: "api", label: "API" }, { value: "feed", label: "Feed" }] },
      { key: "status", label: "Received", type: "select", options: [{ value: "accepted", label: "Accepted" }, { value: "failed", label: "Could Not Use" }] },
    ],
    [],
  );

  const columns = useMemo<ListingColumn<AdminPartnerSubmission>[]>(
    () => [
      {
        id: "story",
        header: "Story",
        hideable: false,
        cell: (s) => (
          <span className="submission-cell flex min-w-0 flex-col">
            {s.article ? (
              <Link href={`/news/${s.article.id}/edit`} className="truncate font-medium hover:underline">
                {s.article.title ?? s.title}
              </Link>
            ) : (
              <span className="truncate font-medium">{s.title}</span>
            )}
            {s.error ? <span className="text-xs text-destructive">{s.error}</span> : <span className="truncate text-xs text-muted-foreground">Their id: {s.external_id}</span>}
          </span>
        ),
      },
      ...(partnerId ? [] : [{ id: "partner", header: "Partner", cell: (s: AdminPartnerSubmission) => (s.partner ? <Link href={`/partners/${s.partner.id}/incoming`} className="text-sm hover:underline">{s.partner.name}</Link> : null) }]),
      { id: "state", header: "Status", cell: (s) => <StatusBadge tone={SUBMISSION_STATE[s.state].tone}>{SUBMISSION_STATE[s.state].label}</StatusBadge> },
      { id: "via", header: "Came By", cell: (s) => <span className="text-sm">{s.via === "feed" ? "Feed" : "API"}</span> },
      { id: "versions", header: "Versions", hiddenByDefault: true, cell: (s) => <span className="text-sm tabular-nums">{s.versions}</span> },
      { id: "updated", header: "Last Received", cell: (s) => <span className="text-sm whitespace-nowrap">{formatRelative(s.updated_at)}</span> },
    ],
    [partnerId],
  );

  return (
    <DataListing<AdminPartnerSubmission>
      name={name}
      endpoint="admin/partner-submissions"
      extraQuery={partnerId ? { "filter[partner]": partnerId } : undefined}
      columns={columns}
      filters={filters}
      getRowId={(s) => s.id}
      searchPlaceholder="Search titles"
      defaultSort="-updated_at"
      empty={{ title: "No Stories Yet", description: "Stories partners send through the API or their feed show here, and wait in the newsroom's review queue." }}
      rowActions={(s) => (
        <>
          {s.article ? <IconAction icon={FileText} label="Open in the Newsroom" href={`/news/${s.article.id}/edit`} /> : null}
          {s.canonical_url ? <IconAction icon={ExternalLink} label="Open the Original" onClick={() => window.open(s.canonical_url ?? "", "_blank", "noopener")} /> : null}
        </>
      )}
    />
  );
}
