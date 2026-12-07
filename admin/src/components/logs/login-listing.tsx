"use client";

import { DataListing, type BulkAction, type ListingColumn, type ListingFilter } from "@/components/data-listing/data-listing";
import { useReasonDialog } from "@/components/reason-dialog";
import { StatusBadge, type StatusTone } from "@/components/status-badge";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { LoginEntry, LoginReviewStatus } from "@cendol/api-client";
import { CheckCheck, Eraser, NotebookPen, Wrench } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { exportActions } from "./export-actions";

/** Plain description of a browser string: "Chrome on Windows". */
function describeDevice(agent: string | null): string {
  if (!agent) return "Unknown device";
  const browser = /Edg\//.test(agent) ? "Edge" : /Chrome\//.test(agent) ? "Chrome" : /Firefox\//.test(agent) ? "Firefox" : /Safari\//.test(agent) ? "Safari" : "A browser";
  const system = /Windows/.test(agent) ? "Windows" : /Android/.test(agent) ? "Android" : /iPhone|iPad/.test(agent) ? "iPhone/iPad" : /Mac OS/.test(agent) ? "Mac" : /Linux/.test(agent) ? "Linux" : "an unknown system";
  return `${browser} on ${system}`;
}

const REVIEW_TONE: Record<LoginReviewStatus, StatusTone> = { noted: "neutral", fixed: "good", no_action: "neutral" };

const REVIEWS: { status: LoginReviewStatus; label: string; icon: typeof NotebookPen; hint: string }[] = [
  { status: "noted", label: "Mark as Noted", icon: NotebookPen, hint: "Seen and written down, e.g. “Their own typo” or “Watching this IP”." },
  { status: "fixed", label: "Mark as Fixed", icon: Wrench, hint: "Sorted out, e.g. “Reset their password” or “Unlocked the account”." },
  { status: "no_action", label: "No Action Needed", icon: CheckCheck, hint: "Nothing to do, e.g. “Forgot password, signed in a minute later”." },
];

const filters: ListingFilter[] = [
  { key: "succeeded", label: "Result", type: "select", options: [{ value: "yes", label: "Success" }, { value: "no", label: "Failed" }] },
  {
    key: "review",
    label: "Review",
    type: "select",
    options: [
      { value: "to_review", label: "Failed, Not Reviewed" },
      { value: "noted", label: "Noted" },
      { value: "fixed", label: "Fixed" },
      { value: "no_action", label: "No Action Needed" },
    ],
  },
  { key: "date_from", label: "From", type: "date" },
  { key: "date_to", label: "To", type: "date" },
];

/** Every sign-in, successful or failed. Failed ones can be ticked and marked noted, fixed or no action, with a remark. */
export function LoginListing() {
  const [askRemark, remarkDialog] = useReasonDialog();

  const columns = useMemo<ListingColumn<LoginEntry>[]>(
    () => [
      { id: "created_at", header: "When", sortKey: "created_at", hideable: false, cell: (e) => <span className="text-sm whitespace-nowrap">{formatDateTime(e.created_at)}</span> },
      {
        id: "identifier",
        header: "Account",
        sortKey: "identifier",
        cell: (e) =>
          e.user ? (
            <Link href={`/users/${e.user.id}/security`} className="flex flex-col hover:underline">
              <span className="text-sm font-medium">{e.user.name}</span>
              <span className="text-xs text-muted-foreground">{e.identifier}</span>
            </Link>
          ) : (
            <span className="text-sm">{e.identifier}</span>
          ),
      },
      {
        id: "result",
        header: "Result",
        cell: (e) =>
          e.succeeded ? (
            <StatusBadge tone="good">Success</StatusBadge>
          ) : (
            <span className="flex flex-col items-start gap-1">
              <StatusBadge tone="danger">Failed</StatusBadge>
              {e.reason ? <span className="text-xs text-muted-foreground">{e.reason}</span> : null}
            </span>
          ),
      },
      {
        id: "review",
        header: "Review",
        cell: (e) =>
          e.succeeded ? (
            <span className="text-muted-foreground">—</span>
          ) : e.review ? (
            <span className="login-review flex max-w-64 flex-col items-start gap-1">
              <StatusBadge tone={REVIEW_TONE[e.review.status]}>{e.review.label}</StatusBadge>
              {e.review.note ? <span className="text-xs">{e.review.note}</span> : null}
              <span className="text-xs text-muted-foreground">
                {e.review.by ?? "Someone"}, {formatDateTime(e.review.at)}
              </span>
            </span>
          ) : (
            <StatusBadge tone="warning">To Review</StatusBadge>
          ),
      },
      { id: "device", header: "Device", cell: (e) => <span className="text-sm">{describeDevice(e.user_agent)}</span> },
      { id: "ip", header: "IP Address", cell: (e) => <span className="font-mono text-xs">{e.ip ?? "—"}</span> },
    ],
    [],
  );

  const bulkActions = useMemo<BulkAction[]>(
    () => [
      ...REVIEWS.map((review) => ({
        key: review.status,
        label: review.label,
        icon: review.icon,
        run: async (ids: string[]) => {
          const note = await askRemark({
            title: `${review.label}: ${ids.length} Selected`,
            description: `${review.hint} Only failed sign-ins are marked; successful ones are skipped.`,
            label: "Remark (Optional)",
            placeholder: "What you found or did",
            confirmLabel: review.label,
            optional: true,
          });
          if (note === null) return { message: "Nothing changed." };
          return api.post<{ message: string }>("admin/login-history/review", { ids: ids.map(Number), status: review.status, note: note || null });
        },
      })),
      {
        key: "clear",
        label: "Clear Review",
        icon: Eraser,
        confirm: (count: number) => ({
          title: `Clear the Review on ${count} Selected?`,
          description: "Failed sign-ins go back to “To Review” and their remarks are removed.",
          confirmLabel: "Clear Review",
        }),
        run: (ids: string[]) => api.post<{ message: string }>("admin/login-history/review", { ids: ids.map(Number), status: "clear" }),
      },
      ...exportActions("admin/login-history/export"),
    ],
    [askRemark],
  );

  return (
    <>
      <DataListing<LoginEntry>
        name="login-history"
        endpoint="admin/login-history"
        responseShape="plain"
        columns={columns}
        filters={filters}
        bulkActions={bulkActions}
        getRowId={(e) => String(e.id)}
        searchPlaceholder="Search by email, phone, IP address or remark"
        defaultSort="-created_at"
        empty={{ title: "No Sign-Ins Yet" }}
      />
      {remarkDialog}
    </>
  );
}
