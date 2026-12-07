import { api } from "@/lib/api";
import type { StatusTone } from "@/components/status-badge";
import type { AdminSiteTemplate, SiteColor, SiteLayoutRequestStatus, SitePageKey, SiteSchema, SiteSectionKey, SiteState } from "@cendol/api-client";
import { useQuery } from "@tanstack/react-query";

/* Business websites in the admin: labels, colours and the template list. */

export const SITE_STATE: Record<SiteState, { label: string; tone: StatusTone }> = {
  draft: { label: "Draft", tone: "neutral" },
  in_review: { label: "Waiting for Review", tone: "warning" },
  live: { label: "Live", tone: "good" },
  live_update_pending: { label: "Live · Changes Waiting", tone: "warning" },
  rejected: { label: "Sent Back", tone: "danger" },
  suspended: { label: "Paused", tone: "danger" },
  offline: { label: "Offline · Plan Lapsed", tone: "neutral" },
};

export const REQUEST_STATUS: Record<SiteLayoutRequestStatus, { label: string; tone: StatusTone }> = {
  new: { label: "Needs a Quote", tone: "warning" },
  quoted: { label: "Quote Sent", tone: "neutral" },
  paid: { label: "Paid · Build It", tone: "good" },
  done: { label: "Done", tone: "good" },
  declined: { label: "Declined", tone: "danger" },
};

export const SECTION_LABELS: Record<SiteSectionKey, string> = {
  hero: "Welcome Banner",
  about: "About Us",
  offerings: "Menu, Products or Services",
  gallery: "Photo Gallery",
  promotions: "Promotions",
  hours: "Opening Hours and Map",
  reviews: "Reviews",
  faq: "Questions and Answers",
  contact: "Contact Us",
};

export const PAGE_LABELS: Record<SitePageKey, string> = { home: "Home", menu: "Menu", gallery: "Gallery", about: "About", contact: "Contact" };

export const COLORS: Record<SiteColor, { label: string; swatch: string }> = {
  pandan: { label: "Pandan Green", swatch: "bg-pandan-600" },
  satay: { label: "Satay Orange", swatch: "bg-satay-500" },
  marigold: { label: "Marigold Yellow", swatch: "bg-marigold-400" },
  gula: { label: "Gula Melaka Brown", swatch: "bg-gula-800" },
  santan: { label: "Santan Cream", swatch: "bg-santan-200" },
  laut: { label: "Straits Blue", swatch: "bg-sky-700" },
};

/** The public site's address for a business website. */
export function publicSiteUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return `${base.replace(/\/$/, "")}${path}`;
}

export function useSiteTemplates() {
  return useQuery({
    queryKey: ["site-templates"],
    queryFn: () => api.get<{ data: AdminSiteTemplate[]; schema: SiteSchema }>("admin/directory/site-templates"),
    staleTime: 30_000,
  });
}

/** What PUT admin/directory/site-templates/{key} needs: the whole template, with some fields changed. */
export function templatePayload(t: AdminSiteTemplate, changes: Partial<Pick<AdminSiteTemplate, "is_active" | "is_starter">> = {}) {
  return {
    name: t.name,
    description: t.description,
    sections: t.sections,
    colors: t.colors,
    is_starter: changes.is_starter ?? t.is_starter,
    is_active: changes.is_active ?? t.is_active,
    translations: t.translations,
  };
}

export const AVAILABILITY = [
  { value: "starter", label: "Every Website Plan" },
  { value: "all", label: "Plans With Every Template" },
] as const;
