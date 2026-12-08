"use client";

import { useConfirm } from "@/components/confirm-dialog";
import { PageHeader } from "@/components/page-header";
import { useReasonDialog } from "@/components/reason-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { WebsiteCompare } from "@/components/websites/website-compare";
import { SiteStateBadge } from "@/components/websites/website-bits";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { notify } from "@/lib/notify";
import { publicSiteUrl, useSiteTemplates } from "@/lib/websites";
import type { AdminSiteDetail, MessageResponse } from "@cendol/api-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChartColumn, CircleCheck, ExternalLink, Pause, Play, Trash2, TriangleAlert, Undo2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </>
  );
}

/** One business website: what changed, and the decision (publish, send back, pause, bring back, delete). */
export default function WebsiteReviewPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const confirm = useConfirm();
  const [askReason, reasonDialog] = useReasonDialog();
  const queryClient = useQueryClient();
  const templates = useSiteTemplates();
  const [busy, setBusy] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ["directory-website", id],
    queryFn: () => api.get<{ data: AdminSiteDetail }>(`admin/directory/sites/${id}`).then((r) => r.data),
  });

  async function act(key: string, request: () => Promise<MessageResponse>, after?: () => void) {
    setBusy(key);
    try {
      const r = await request();
      notify.success(r.message);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["directory-website", id] }),
        queryClient.invalidateQueries({ queryKey: ["listing"] }),
        queryClient.invalidateQueries({ queryKey: ["directory-summary"] }),
      ]);
      after?.();
    } catch (error) {
      notify.error(error);
    } finally {
      setBusy(null);
    }
  }

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }
  if (query.isError) return <p className="text-sm text-destructive">{query.error.message}</p>;

  const site = query.data;
  const waiting = site.review === "pending";
  const templateName = (key: string) => templates.data?.data.find((t) => t.key === key)?.name ?? key;
  // what to compare against the live copy: the copy sent for review, otherwise the owner's unsent draft
  const left = site.pending ?? (site.template ? { template: site.template, color: site.color, sections: site.sections } : null);
  const leftLabel = site.pending ? "Waiting for Review" : "Owner's Draft (Not Sent)";

  const publish = async () => {
    const ok = await confirm({
      title: "Publish this website?",
      description: site.published ? "The live website is replaced by the copy waiting for review." : "The website goes online at its address straight away.",
      confirmLabel: "Publish",
    });
    if (ok) void act("approve", () => api.post(`admin/directory/sites/${id}/approve`));
  };
  const sendBack = async () => {
    const note = await askReason({
      title: "Send it back to the owner?",
      description: site.published ? "The live website stays as it is. The owner sees your note and can send changes again." : "The owner sees your note and can send it again.",
      label: "What to change (the owner will see this)",
      requiredMessage: "Tell the owner what to change.",
      confirmLabel: "Send Back",
    });
    if (note !== null) void act("reject", () => api.post(`admin/directory/sites/${id}/reject`, { note }));
  };
  const pause = async () => {
    const note = await askReason({
      title: "Pause this website?",
      description: "It goes offline until you bring it back. The owner sees your note.",
      label: "Reason (the owner will see this)",
      requiredMessage: "Say why, so the owner knows what to fix.",
      confirmLabel: "Pause",
      danger: true,
    });
    if (note !== null) void act("suspend", () => api.post(`admin/directory/sites/${id}/suspend`, { note }));
  };
  const restore = async () => {
    const ok = await confirm({ title: "Bring this website back?", description: "It goes live again if the plan still includes a website.", confirmLabel: "Bring Back" });
    if (ok) void act("restore", () => api.post(`admin/directory/sites/${id}/restore`));
  };
  const remove = async () => {
    const ok = await confirm({ title: "Delete this website?", description: "The website and its drafts are removed. The place listing stays.", confirmLabel: "Delete", danger: true });
    if (ok) void act("delete", () => api.delete(`admin/directory/sites/${id}`), () => router.push("/directory/websites/all"));
  };

  return (
    <div className="website-review flex flex-col gap-6">
      {reasonDialog}
      <PageHeader
        back="/directory/websites"
        backLabel="Websites"
        title={site.business?.name ?? "Website"}
        description={site.path ?? undefined}
        actions={
          <>
            {site.published_at || site.views ? (
              <Button variant="outline" asChild>
                <Link href={`/directory/websites/${id}/stats`}>
                  <ChartColumn />
                  Statistics
                </Link>
              </Button>
            ) : null}
            {site.is_online && site.path ? (
              <Button variant="outline" asChild>
                <a href={publicSiteUrl(site.path)} target="_blank" rel="noreferrer">
                  <ExternalLink />
                  Open Live Website
                </a>
              </Button>
            ) : null}
          </>
        }
      />

      <section className="panel-card flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <SiteStateBadge state={site.state} />
          {site.is_custom ? <span className="text-sm text-muted-foreground">Custom Layout</span> : null}
        </div>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)]">
          <Fact label="Plan">{site.plan?.name ?? "No plan"}</Fact>
          <Fact label="Template">{site.template ? templateName(site.template) : "—"}</Fact>
          <Fact label="Sent By">{site.submitted_by ? `${site.submitted_by}, ${formatDateTime(site.submitted_at)}` : "—"}</Fact>
          <Fact label="Last Decision">{site.reviewed_by ? `${site.reviewed_by}, ${formatDateTime(site.reviewed_at)}` : "—"}</Fact>
          <Fact label="Published">{site.published_at ? formatDateTime(site.published_at) : "Never"}</Fact>
          <Fact label="Visits">
            {site.views ? (
              <Link href={`/directory/websites/${id}/stats`} className="font-medium hover:underline" title="See visits, taps and sections by day">
                {site.views.toLocaleString()}
              </Link>
            ) : (
              "0"
            )}
          </Fact>
          <Fact label="Listing">
            {site.business ? (
              <Link href={`/directory/businesses/${site.business.id}/details`} className="font-medium hover:underline">
                Open the place listing
              </Link>
            ) : (
              "—"
            )}
          </Fact>
          <Fact label="Sections">
            {site.usage.sections} on · {site.usage.pages} {site.usage.pages === 1 ? "page" : "pages"}
          </Fact>
        </dl>
        {site.review_note ? <p className="rounded-md bg-muted px-3 py-2 text-sm">Last note to the owner: {site.review_note}</p> : null}
        {site.problems.length ? (
          <div className="flex gap-2 rounded-md border border-marigold-300 bg-marigold-50 px-3 py-2 text-sm dark:border-marigold-800 dark:bg-marigold-950/40">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <ul className="flex flex-col gap-1">
              {site.problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2">
          {waiting ? (
            <>
              <Button onClick={publish} disabled={busy !== null}>
                <CircleCheck />
                Publish
              </Button>
              <Button variant="outline" onClick={sendBack} disabled={busy !== null}>
                <Undo2 />
                Send Back
              </Button>
            </>
          ) : null}
          {site.status === "live" ? (
            <Button variant="outline" onClick={pause} disabled={busy !== null}>
              <Pause />
              Pause
            </Button>
          ) : null}
          {site.status === "suspended" ? (
            <Button variant="outline" onClick={restore} disabled={busy !== null}>
              <Play />
              Bring Back
            </Button>
          ) : null}
          <Button variant="destructive" onClick={remove} disabled={busy !== null}>
            <Trash2 />
            Delete
          </Button>
        </div>
      </section>

      <section className="panel-card">
        <WebsiteCompare left={left} right={site.published} leftLabel={leftLabel} rightLabel="Live Now" media={site.media} templateName={templateName} />
      </section>
    </div>
  );
}
