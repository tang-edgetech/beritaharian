import type { AdminBanner, BannerAction, BannerLevel } from "@cendol/api-client";
import { AtSign, ExternalLink, Image, Link2, MessageCircle, type LucideIcon } from "lucide-react";

export const BANNER_ACTIONS: { value: BannerAction; label: string; hint: string; icon: LucideIcon }[] = [
  { value: "link", label: "Open a Page", hint: "A page on this site (/business) or a full web address. Opens in the same tab.", icon: Link2 },
  { value: "new_tab", label: "Open a Website in a New Tab", hint: "A full web address, e.g. an advertiser's site. Readers keep our page open.", icon: ExternalLink },
  { value: "whatsapp", label: "Start a WhatsApp Chat", hint: "For enquiries. Readers' WhatsApp opens with your greeting typed in.", icon: MessageCircle },
  { value: "email", label: "Write an E-Mail", hint: "Readers' e-mail app opens with the subject filled in.", icon: AtSign },
  { value: "none", label: "Picture Only", hint: "Nothing happens on tap.", icon: Image },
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

/** Where a banner shows on the home page, highest first. Later, paid placement levels will set this. */
export const BANNER_LEVELS: { value: BannerLevel; label: string; hint: string; min: [number, number]; best: string; aspect: string }[] = [
  { value: "premium", label: "Premium", hint: "The big slider at the very top of the home page.", min: [1200, 400], best: "1920 × 640", aspect: "aspect-[3/1]" },
  { value: "standard", label: "Standard", hint: "A picture card in the strip under the top stories.", min: [800, 450], best: "1200 × 675", aspect: "aspect-video" },
  { value: "basic", label: "Basic", hint: "A small tile in the “Promotions” row further down.", min: [600, 450], best: "800 × 600", aspect: "aspect-[4/3]" },
];

export const levelOf = (level: BannerLevel) => BANNER_LEVELS.find((l) => l.value === level) ?? BANNER_LEVELS[0];

/** A promotion pinned to the top of a news section (e.g. Events) for its dates. */
export const SECTION_RULE = { label: "Pinned", hint: "Pinned to the top of one news section for its dates.", min: [800, 450] as [number, number], best: "1200 × 675", aspect: "aspect-video" };

/** Picture rules for where a banner shows: a home page level, or pinned on a section. */
export const ruleFor = (level: BannerLevel, section: string | null | undefined) => (section ? SECTION_RULE : levelOf(level));

/** Taps per 100 views, e.g. "2.4%"; a dash until it has been seen. */
export const tapRate = (b: Pick<AdminBanner, "clicks" | "views">) => (b.views ? `${((b.clicks / b.views) * 100).toFixed(1)}%` : "–");
