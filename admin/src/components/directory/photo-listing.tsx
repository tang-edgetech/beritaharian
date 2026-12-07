"use client";

import { useConfirm } from "@/components/confirm-dialog";
import { DataListing, type BulkAction, type ListingColumn, type ListingFilter } from "@/components/data-listing/data-listing";
import { IconAction } from "@/components/icon-action";
import { useReasonDialog } from "@/components/reason-dialog";
import { RouteTabs } from "@/components/route-tabs";
import { StatusBadge } from "@/components/status-badge";
import { api } from "@/lib/api";
import { cancelled } from "@/lib/civic";
import { formatRelative } from "@/lib/format";
import { notify } from "@/lib/notify";
import type { AdminPlacePhoto, MessageResponse, PhotoChecks, PhotoSubmissionStatus, Query } from "@cendol/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { CircleCheck, CircleX, EyeOff, ImageOff } from "lucide-react";
import { useMemo } from "react";

const STATUS: Record<PhotoSubmissionStatus, { label: string; tone: "warning" | "good" | "neutral" }> = {
  pending: { label: "Waiting", tone: "warning" },
  approved: { label: "On the Page", tone: "good" },
  rejected: { label: "Turned Down", tone: "neutral" },
};

/** Ready-made reasons, so turning down many photos stays quick and polite. */
const REASON_HINT = "e.g. The photo doesn't show this place clearly.";

export function PhotoTabs() {
  return (
    <RouteTabs
      label="Visitor photos"
      tabs={[
        { href: "/directory/photos", label: "Waiting" },
        { href: "/directory/photos/decided", label: "Decided" },
      ]}
    />
  );
}

function size(bytes: number): string {
  return bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
}

/** The upload checks in plain words: size, sharpness and light. */
function Checks({ checks }: { checks: PhotoChecks | null }) {
  if (!checks) return <span className="text-sm text-muted-foreground">—</span>;
  const sharp = checks.sharpness >= 150 ? "Sharp" : checks.sharpness >= 70 ? "Fairly sharp" : "A bit soft";
  const light = checks.brightness < 60 ? "Dark" : checks.brightness > 200 ? "Bright" : "Well lit";
  return (
    <span className="photo-checks flex flex-col text-sm">
      <span>
        {checks.width} × {checks.height}
      </span>
      <span className="text-xs text-muted-foreground">
        {size(checks.bytes)} · {sharp} · {light}
      </span>
    </span>
  );
}

/** Photos readers sent for places. "Waiting" shows ones to check; "Decided" shows approved and turned-down ones. */
export function PhotoListing({ decided }: { decided?: boolean }) {
  const name = decided ? "photos-decided" : "photos-waiting";
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [askReason, reasonDialog] = useReasonDialog();
  const extraQuery = useMemo<Query>(() => (decided ? { "filter[status]": "approved,rejected" } : { "filter[status]": "pending" }), [decided]);
  const filters = useMemo<ListingFilter[]>(
    () =>
      decided
        ? [
            {
              key: "status",
              label: "Decision",
              type: "select",
              options: [
                { value: "approved", label: "On the Page" },
                { value: "rejected", label: "Turned Down" },
              ],
            },
          ]
        : [],
    [decided],
  );

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["listing", name] });
    await queryClient.invalidateQueries({ queryKey: ["directory-summary"] });
  };

  async function decide(p: AdminPlacePhoto, action: "approve" | "reject" | "withdraw") {
    let reason: string | null = null;
    if (action === "approve") {
      const ok = await confirm({
        title: "Approve This Photo?",
        description: `It goes on ${p.place?.name ?? "the place"} under “Photos from visitors”, credited to the sender's first name.`,
        confirmLabel: "Approve",
      });
      if (!ok) return;
    } else {
      reason = await askReason({
        title: action === "reject" ? "Turn Down This Photo?" : "Take This Photo off the Page?",
        description: "The photo is deleted. The sender sees your reason next to it, so keep it polite.",
        label: "Reason (the Sender Will See This)",
        placeholder: REASON_HINT,
        requiredMessage: "Please write a short reason. The sender will see it.",
        confirmLabel: action === "reject" ? "Turn Down" : "Take Off",
        danger: true,
      });
      if (reason === null) return;
    }
    try {
      notify.success((await api.post<MessageResponse>(`admin/directory/photos/${p.id}/decide`, { action, reason })).message);
      await refresh();
    } catch (error) {
      notify.error(error);
    }
  }

  const columns = useMemo<ListingColumn<AdminPlacePhoto>[]>(
    () => [
      {
        id: "photo",
        header: "Photo",
        hideable: false,
        cell: (p) =>
          p.photo ? (
            <a href={p.photo.large ?? p.photo.card ?? "#"} target="_blank" rel="noreferrer" className="photo-thumb block size-16 overflow-hidden rounded-md border bg-muted" title="Open full size in a new tab">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.photo.thumb ?? ""} alt={p.caption ?? "Photo from a visitor"} className="size-full object-cover" />
            </a>
          ) : (
            <span className="photo-thumb-gone flex size-16 items-center justify-center rounded-md border bg-muted text-muted-foreground" title="Deleted">
              <ImageOff className="size-5" aria-hidden />
            </span>
          ),
      },
      {
        id: "place",
        header: "Place",
        cell: (p) => (
          <span className="flex min-w-0 flex-col">
            <span className="font-medium">{p.place?.name ?? "Deleted Place"}</span>
            <span className="line-clamp-2 text-xs text-muted-foreground">{p.caption ?? "No caption"}</span>
          </span>
        ),
      },
      {
        id: "sender",
        header: "Sent By",
        cell: (p) => (
          <span className="flex min-w-0 flex-col text-sm">
            {p.sender?.name ?? "—"}
            <span className="truncate text-xs text-muted-foreground">{p.sender?.email}</span>
          </span>
        ),
      },
      { id: "checks", header: "Quality", cell: (p) => <Checks checks={p.checks} /> },
      { id: "status", header: "Status", cell: (p) => <StatusBadge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</StatusBadge> },
      { id: "created_at", header: "Sent", sortKey: "created_at", cell: (p) => <span className="text-sm whitespace-nowrap">{formatRelative(p.created_at)}</span> },
      ...(decided
        ? [
            {
              id: "reviewed_at",
              header: "Decided",
              sortKey: "reviewed_at",
              cell: (p: AdminPlacePhoto) => (
                <span className="flex flex-col text-sm">
                  <span className="whitespace-nowrap">{formatRelative(p.reviewed_at)}</span>
                  <span className="line-clamp-2 text-xs text-muted-foreground">{[p.reviewer, p.reason].filter(Boolean).join(" · ")}</span>
                </span>
              ),
            },
          ]
        : []),
    ],
    [decided],
  );

  const bulk = (action: "approve" | "reject", reason?: string) => (ids: string[]) =>
    api.post<MessageResponse>("admin/directory/photos/bulk", { action, ids, reason }).then(async (r) => {
      await queryClient.invalidateQueries({ queryKey: ["directory-summary"] });
      return r;
    });

  const bulkActions: BulkAction[] = decided
    ? []
    : [
        {
          key: "approve",
          label: "Approve",
          icon: CircleCheck,
          confirm: (n) => ({
            title: `Approve ${n} ${n === 1 ? "Photo" : "Photos"}?`,
            description: "They go on their place pages under “Photos from visitors”, credited to each sender's first name.",
            confirmLabel: "Approve",
          }),
          run: bulk("approve"),
        },
        {
          key: "reject",
          label: "Turn Down",
          icon: CircleX,
          danger: true,
          run: async (ids) => {
            const reason = await askReason({
              title: `Turn Down ${ids.length} ${ids.length === 1 ? "Photo" : "Photos"}?`,
              description: "The photos are deleted. Each sender sees this reason, so keep it polite and general.",
              label: "Reason (the Senders Will See This)",
              placeholder: REASON_HINT,
              requiredMessage: "Please write a short reason. Each sender will see it.",
              confirmLabel: "Turn Down",
              danger: true,
            });
            if (reason === null) throw cancelled();
            return bulk("reject", reason)(ids);
          },
        },
      ];

  return (
    <>
      <DataListing<AdminPlacePhoto>
        name={name}
        endpoint="admin/directory/photos"
        columns={columns}
        filters={filters}
        extraQuery={extraQuery}
        getRowId={(p) => p.id}
        searchPlaceholder="Search places, captions, senders"
        defaultSort={decided ? "-reviewed_at" : "created_at"}
        bulkActions={bulkActions}
        empty={
          decided
            ? { title: "No Decided Photos" }
            : { title: "No Photos Waiting", description: "When a reader sends a photo of a place from the site, it shows up here for a check." }
        }
        rowActions={(p) =>
          p.status === "pending" ? (
            <>
              <IconAction icon={CircleCheck} label="Approve" onClick={() => decide(p, "approve")} />
              <IconAction icon={CircleX} label="Turn Down" onClick={() => decide(p, "reject")} />
            </>
          ) : p.status === "approved" ? (
            <IconAction icon={EyeOff} label="Take off the Place Page" onClick={() => decide(p, "withdraw")} />
          ) : null
        }
      />
      {reasonDialog}
    </>
  );
}
