import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import type { AdminPartner, PartnerScope, PartnerSubmissionState, PartnerSummary } from "@cendol/api-client";
import { useQuery } from "@tanstack/react-query";

export const PARTNER_SCOPES: { value: PartnerScope; label: string; hint: string }[] = [
  { value: "news:read", label: "Read Our News", hint: "Published stories, categories and areas. Stories that came from partners are never included." },
  { value: "alerts:read", label: "Read Our Alerts", hint: "Public alerts (no reporter names)." },
  { value: "places:read", label: "Read Our Places", hint: "Active business listings." },
  { value: "news:write", label: "Send Us Stories", hint: "Through the API or their feed. Every story waits for an editor." },
];

export const scopeLabel = (scope: string) => PARTNER_SCOPES.find((s) => s.value === scope)?.label ?? scope;

export const PARTNER_STATUS: Record<AdminPartner["status"], { label: string; tone: "good" | "neutral" }> = {
  active: { label: "Active", tone: "good" },
  suspended: { label: "Paused", tone: "neutral" },
};

export const SUBMISSION_STATE: Record<PartnerSubmissionState, { label: string; tone: "good" | "warning" | "danger" | "neutral" }> = {
  in_review: { label: "With the Newsroom", tone: "warning" },
  published: { label: "Published", tone: "good" },
  rejected: { label: "Not Used", tone: "neutral" },
  failed: { label: "Could Not Use", tone: "danger" },
};

/** What each webhook event means, in words staff and partners understand. */
export const WEBHOOK_EVENTS: { value: string; label: string; scope: PartnerScope }[] = [
  { value: "news.published", label: "A story is published", scope: "news:read" },
  { value: "news.updated", label: "A live story changes", scope: "news:read" },
  { value: "news.removed", label: "A story is taken down", scope: "news:read" },
  { value: "alert.published", label: "An alert goes up", scope: "alerts:read" },
  { value: "alert.updated", label: "An alert changes", scope: "alerts:read" },
  { value: "alert.resolved", label: "An alert is resolved", scope: "alerts:read" },
  { value: "alert.removed", label: "An alert is taken down", scope: "alerts:read" },
  { value: "submission.published", label: "Their story is published", scope: "news:write" },
  { value: "submission.rejected", label: "Their story is not used", scope: "news:write" },
];

export const eventLabel = (event: string) => (event === "ping" ? "Test" : (WEBHOOK_EVENTS.find((e) => e.value === event)?.label ?? event));

/** Counts for the menu and the partners page. */
export function usePartnerSummary() {
  const { can } = useAuth();
  return useQuery({
    queryKey: ["partner-summary"],
    queryFn: () => api.get<{ data: PartnerSummary }>("admin/partners/summary").then((r) => r.data),
    enabled: can("partners.manage"),
    refetchInterval: 120_000,
  });
}
