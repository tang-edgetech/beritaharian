import type { AdminBanner, BannerAction } from "@cendol/api-client";
import { AtSign, ExternalLink, Image, Link2, MessageCircle, type LucideIcon } from "lucide-react";

export const BANNER_ACTIONS: { value: BannerAction; label: string; hint: string; icon: LucideIcon }[] = [
  { value: "link", label: "Open a page", hint: "A page on this site (/places) or a full web address. Opens in the same tab.", icon: Link2 },
  { value: "new_tab", label: "Open a website in a new tab", hint: "A full web address, e.g. an advertiser's site. Readers keep our page open.", icon: ExternalLink },
  { value: "whatsapp", label: "Start a WhatsApp chat", hint: "For enquiries. Readers' WhatsApp opens with your greeting typed in.", icon: MessageCircle },
  { value: "email", label: "Write an e-mail", hint: "Readers' e-mail app opens with the subject filled in.", icon: AtSign },
  { value: "none", label: "Picture only", hint: "Nothing happens on tap.", icon: Image },
];

export const BANNER_STATE: Record<AdminBanner["state"], { label: string; tone: "good" | "warning" | "neutral" }> = {
  live: { label: "Showing", tone: "good" },
  scheduled: { label: "Scheduled", tone: "warning" },
  ended: { label: "Ended", tone: "neutral" },
  off: { label: "Off", tone: "neutral" },
};

export function bannerActionLabel(b: AdminBanner): string {
  const action = BANNER_ACTIONS.find((a) => a.value === b.action_type);
  return b.action_type === "none" ? "Picture only" : `${action?.label ?? b.action_type}: ${b.action_value ?? ""}`;
}
