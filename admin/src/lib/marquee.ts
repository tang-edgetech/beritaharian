import type { AdminMarqueeItem, MarqueeKind } from "@cendol/api-client";
import { Flame, Info, Siren, Timer, type LucideIcon } from "lucide-react";
import { BANNER_ACTIONS } from "./banners";

/** The kinds of marquee line; urgent lines always run first and turn the strip red. */
export const MARQUEE_KINDS: { value: MarqueeKind; label: string; hint: string; icon: LucideIcon; tone: "danger" | "warning" | "good" | "neutral" }[] = [
  { value: "urgent", label: "Urgent", hint: "Road closures, floods, outages. Runs first; the whole strip turns red.", icon: Siren, tone: "danger" },
  { value: "hot_deal", label: "Hot Deal", hint: "A deal worth knowing about today.", icon: Flame, tone: "warning" },
  { value: "limited_offer", label: "Limited Offer", hint: "An offer that ends soon. Set an end date.", icon: Timer, tone: "warning" },
  { value: "notice", label: "Notice", hint: "A plain announcement.", icon: Info, tone: "neutral" },
];

export const kindOf = (kind: MarqueeKind) => MARQUEE_KINDS.find((k) => k.value === kind) ?? MARQUEE_KINDS[3];

export function marqueeActionLabel(m: AdminMarqueeItem): string {
  const action = BANNER_ACTIONS.find((a) => a.value === m.action_type);
  return m.action_type === "none" ? "Text only" : `${action?.label ?? m.action_type}: ${m.action_value ?? ""}`;
}
