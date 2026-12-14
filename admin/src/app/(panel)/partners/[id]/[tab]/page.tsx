"use client";

import { useConfirm } from "@/components/confirm-dialog";
import { PageHeader } from "@/components/page-header";
import { PartnerKeys, PartnerRequests, PartnerWebhooks } from "@/components/partners/partner-access";
import { PartnerForm } from "@/components/partners/partner-form";
import { SubmissionListing } from "@/components/partners/partner-listing";
import { RouteTabs } from "@/components/route-tabs";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { formatRelative } from "@/lib/format";
import { notify } from "@/lib/notify";
import { PARTNER_STATUS } from "@/lib/partners";
import type { AdminPartner, FeedFetchResult, MessageResponse } from "@cendol/api-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Pause, Play, Rss, Trash2 } from "lucide-react";
import { notFound, useParams, useRouter } from "next/navigation";
import { useState } from "react";

const TABS = ["details", "keys", "webhooks", "incoming", "activity"] as const;

export default function PartnerDetailPage() {
  const { id, tab } = useParams<{ id: string; tab: string }>();
  const router = useRouter();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [fetching, setFetching] = useState(false);
  const query = useQuery({
    queryKey: ["partner", id],
    queryFn: () => api.get<{ data: AdminPartner }>(`admin/partners/${id}`).then((r) => r.data),
  });

  if (!TABS.includes(tab as (typeof TABS)[number])) notFound();
  const partner = query.data;
  const writes = partner?.scopes.includes("news:write");

  const tabs = [
    { href: `/partners/${id}/details`, label: "Details" },
    { href: `/partners/${id}/keys`, label: "Keys" },
    { href: `/partners/${id}/webhooks`, label: "Webhooks" },
    ...(writes ? [{ href: `/partners/${id}/incoming`, label: "Stories They Sent" }] : []),
    { href: `/partners/${id}/activity`, label: "Activity" },
  ];

  async function toggle() {
    if (!partner) return;
    const pausing = partner.status === "active";
    if (pausing && !(await confirm({ title: `Pause access for ${partner.name}?`, description: "Their keys stop working straight away, and webhooks stop.", confirmLabel: "Pause Access", danger: true }))) return;
    try {
      const result = await api.post<{ message: string; data: AdminPartner }>(`admin/partners/${partner.id}/status`, { action: pausing ? "suspend" : "activate" });
      notify.success(result.message);
      queryClient.setQueryData(["partner", id], result.data);
      await queryClient.invalidateQueries({ queryKey: ["listing"] });
    } catch (error) {
      notify.error(error);
    }
  }

  async function fetchFeed() {
    if (!partner) return;
    setFetching(true);
    try {
      const result = await api.post<{ message: string; data: FeedFetchResult }>(`admin/partners/${partner.id}/feed`);
      notify.success(result.message);
      queryClient.setQueryData(["partner", id], result.data.partner);
      await queryClient.invalidateQueries({ queryKey: ["listing"] });
    } catch (error) {
      notify.error(error);
      await query.refetch();
    } finally {
      setFetching(false);
    }
  }

  async function remove() {
    if (!partner) return;
    const ok = await confirm({
      title: `Delete ${partner.name}?`,
      description: "Their keys, webhooks and call log are deleted, and they lose access straight away. Stories they sent stay in the newsroom. To stop them for now, pause access instead.",
      confirmLabel: "Delete Partner",
      danger: true,
    });
    if (!ok) return;
    try {
      notify.success((await api.delete<MessageResponse>(`admin/partners/${partner.id}`)).message);
      await queryClient.invalidateQueries({ queryKey: ["listing"] });
      router.push("/partners");
    } catch (error) {
      notify.error(error);
    }
  }

  return (
    <>
      <PageHeader
        back="/partners"
        backLabel="Partners"
        title={partner ? partner.name : <Skeleton className="h-8 w-64" />}
        description={
          partner ? (
            <span className="flex flex-wrap items-center gap-2">
              <StatusBadge tone={PARTNER_STATUS[partner.status].tone}>{PARTNER_STATUS[partner.status].label}</StatusBadge>
              <span>{partner.active_keys} active {partner.active_keys === 1 ? "key" : "keys"}</span>
              <span aria-hidden>·</span>
              <span>{partner.last_call_at ? `last call ${formatRelative(partner.last_call_at)}` : "no calls yet"}</span>
              {partner.feed_enabled ? (
                <>
                  <span aria-hidden>·</span>
                  <span className={partner.feed_error ? "text-destructive" : undefined}>
                    {partner.feed_error ? `Feed problem: ${partner.feed_error}` : partner.feed_checked_at ? `feed read ${formatRelative(partner.feed_checked_at)}` : "feed not read yet"}
                  </span>
                </>
              ) : null}
            </span>
          ) : null
        }
        actions={
          partner ? (
            <div className="flex flex-wrap gap-2">
              {partner.feed_url && writes ? (
                <Button variant="outline" onClick={fetchFeed} disabled={fetching}>
                  {fetching ? <Loader2 className="animate-spin" /> : <Rss />}
                  Read Feed Now
                </Button>
              ) : null}
              <Button variant="outline" onClick={toggle}>
                {partner.status === "active" ? <Pause /> : <Play />}
                {partner.status === "active" ? "Pause Access" : "Switch On"}
              </Button>
              <Button variant="ghost" className="text-destructive" onClick={remove}>
                <Trash2 />
                Delete
              </Button>
            </div>
          ) : null
        }
      />
      <RouteTabs tabs={tabs} label="Partner sections" />
      {query.isPending ? (
        <Skeleton className="h-72 w-full rounded-xl" />
      ) : query.isError ? (
        <div className="panel-card text-center">
          <p className="font-medium">{query.error.message}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => query.refetch()}>
            Try Again
          </Button>
        </div>
      ) : partner ? (
        <>
          {tab === "details" ? <PartnerForm key={partner.updated_at} partner={partner} /> : null}
          {tab === "keys" ? <PartnerKeys partner={partner} /> : null}
          {tab === "webhooks" ? <PartnerWebhooks partner={partner} /> : null}
          {tab === "incoming" ? <SubmissionListing partnerId={partner.id} name={`partner-submissions-${partner.id}`} /> : null}
          {tab === "activity" ? <PartnerRequests partner={partner} /> : null}
        </>
      ) : null}
    </>
  );
}
