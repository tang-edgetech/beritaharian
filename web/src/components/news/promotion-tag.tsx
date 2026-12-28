import { getServerT } from "@/i18n/server";
import { Megaphone } from "lucide-react";

/** Shown on every story a business paid for or arranged, so readers always know. */
export async function PromotionTag({ size = "sm" }: { size?: "sm" | "md" }) {
  const t = await getServerT();
  return (
    <span
      className={`promotion-tag inline-flex w-fit items-center gap-1 rounded-full bg-marigold-200 font-black ring-1 ring-gula-900/40 tracking-wide text-gula-900 uppercase dark:bg-marigold-400 ${size === "md" ? "px-3 py-1 text-xs" : "px-2 py-0.5 text-[0.65rem]"}`}
      title={t("A business paid for or arranged this story")}
    >
      <Megaphone className={size === "md" ? "size-3.5" : "size-3"} aria-hidden />
      {t("Promotion")}
    </span>
  );
}
