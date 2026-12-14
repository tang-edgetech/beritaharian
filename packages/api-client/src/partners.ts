/*
  Partner API: other platforms that read our news, alerts and places, or send us stories (Admin › Partners).
*/

export type PartnerScope = "news:read" | "alerts:read" | "places:read" | "news:write";
export type PartnerStatus = "active" | "suspended";
export type PartnerSubmissionState = "in_review" | "published" | "rejected" | "failed";

export interface AdminPartner {
  id: string;
  name: string;
  slug: string;
  website: string | null;
  status: PartnerStatus;
  scopes: PartnerScope[];
  allowed_ips: string[];
  feed_url: string | null;
  feed_enabled: boolean;
  feed_checked_at: string | null;
  feed_error: string | null;
  active_keys: number;
  last_call_at: string | null;
  created_at: string | null;
  updated_at: string | null;
  // on the partner's own page
  contact_name?: string | null;
  contact_email?: string | null;
  credit?: string | null;
  default_category?: string | null;
  notes?: string | null;
  created_by?: { id: number; name: string } | null;
}

export interface PartnerInput {
  name: string;
  website: string | null;
  contact_name: string | null;
  contact_email: string | null;
  allowed_ips: string[];
  scopes: PartnerScope[];
  credit: string | null;
  default_category: string | null;
  feed_url: string | null;
  feed_enabled: boolean;
  notes: string | null;
}

export interface AdminPartnerKey {
  id: string;
  name: string;
  /** e.g. "cs_ab12cd34ef56_…": enough to recognise it, never the whole key */
  hint: string;
  state: "active" | "revoked" | "expired";
  last_used_at: string | null;
  last_used_ip: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  created_by: string | null;
  created_at: string | null;
  /** only in the answer that made it */
  key?: string;
}

export interface AdminPartnerWebhook {
  id: string;
  url: string;
  events: string[];
  is_active: boolean;
  failure_count: number;
  last_success_at: string | null;
  last_failure_at: string | null;
  created_at: string | null;
  /** only when it was made or its secret was changed */
  secret?: string;
}

export interface AdminWebhookDelivery {
  id: string;
  event: string;
  status: "pending" | "delivered" | "failed";
  attempts: number;
  response_status: number | null;
  error: string | null;
  url: string | null;
  delivered_at: string | null;
  created_at: string | null;
}

export interface AdminPartnerSubmission {
  id: string;
  external_id: string;
  via: "api" | "feed";
  state: PartnerSubmissionState;
  title: string;
  canonical_url: string | null;
  versions: number;
  error: string | null;
  partner: { id: string; name: string } | null;
  article: { id: string; status: string; title: string | null } | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface AdminPartnerRequest {
  id: number;
  method: string;
  path: string;
  status: number;
  code: string | null;
  ip: string;
  duration_ms: number | null;
  key: { name: string; hint: string } | null;
  created_at: string | null;
}

export interface PartnerSummary {
  partners: number;
  stories_in_review: number;
  failed_webhooks: number;
  feed_errors: number;
  scopes: { value: PartnerScope; label: string }[];
  events: { value: string; scope: PartnerScope }[];
}

export interface FeedFetchResult {
  read: number;
  new: number;
  updated: number;
  skipped: number;
  error: string | null;
  partner: AdminPartner;
}
