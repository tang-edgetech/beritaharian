import { getSponsored, type SponsoredSlot } from "@/lib/sponsored";
import { ShoutoutStrip, SponsoredCards } from "./sponsored-cards";

/**
 * Fetches what is paid and running today in one slot and draws it (server only).
 * Draws nothing when the slot is empty, so the page looks the same as before.
 */
export async function SponsoredSlotBlock({
  slot,
  sector,
  area,
  label = "Sponsored places",
  className,
}: {
  slot: SponsoredSlot;
  sector?: string;
  area?: string;
  label?: string;
  className?: string;
}) {
  const items = await getSponsored(slot, { sector, area });
  if (slot === "shoutout_strip") return <ShoutoutStrip items={items} className={className} />;
  return <SponsoredCards items={items.slice(0, 2)} label={label} className={className} />;
}
