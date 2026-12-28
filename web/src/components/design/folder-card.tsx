import { BOLD_TONE, BOLD_TONE_ALT, type BoldTone } from "@/components/design/tones";
import Link from "@/components/site/link";
import type { ReactNode } from "react";

interface FolderCardProps {
  href: string;
  title: string;
  /** Small line above the title: the section, "Open Now", "Verified Owner"… */
  eyebrow?: ReactNode;
  /** A sentence or two under the title, for the bigger cards. */
  text?: string | null;
  /** Small line at the bottom: the area, stars, the time… */
  footer?: ReactNode;
  /** An optional picture above the words. The card is meant to look finished without one. */
  media?: ReactNode;
  tone?: BoldTone;
  /** Use the second shade: the card before it has the same colour. */
  alt?: boolean;
  /** lead: the one big card of a page. wide: a card two columns across. */
  size?: "normal" | "wide" | "lead";
  /** Heading level that fits the page around it. */
  as?: "h2" | "h3" | "h4";
  /** The language of the title and text when it differs from the page's. */
  lang?: string;
  className?: string;
}

/** The folder outline with its tab; the tab takes the colour of the card. */
export const FOLDER_SHAPE = "relative mt-5 rounded-card rounded-tl-none before:absolute before:-top-4 before:left-0 before:h-4.5 before:w-2/5 before:rounded-tl-xl before:rounded-tr-2xl before:bg-inherit";

const HEADLINE_SIZE = { normal: "text-xl sm:text-2xl", wide: "text-2xl sm:text-3xl", lead: "text-3xl sm:text-4xl lg:text-5xl" };

/**
 * A card shaped like a folder with a tab, in one solid colour. The whole card is one tap: the title is the link and
 * covers the card, so screen readers hear only the title. Mix the colours and sizes in a row.
 */
export function FolderCard({ href, title, eyebrow, text, footer, media, tone = "gula", alt = false, size = "normal", as: Heading = "h3", lang, className = "" }: FolderCardProps) {
  const lead = size === "lead";
  return (
    <article
      className={`folder-card group flex min-w-0 flex-col justify-between gap-4 ${FOLDER_SHAPE} has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-pandan-500 ${lead ? "min-h-56 p-5 sm:p-7" : "min-h-44 p-4 sm:p-5"} ${(alt ? BOLD_TONE_ALT : BOLD_TONE)[tone]} ${className}`}
    >
      <div className={`folder-card-body ${media && size !== "normal" ? "grid gap-4 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] sm:gap-6" : "flex flex-col gap-3"}`}>
        {media ? <div className={`folder-card-media aspect-video overflow-hidden rounded-xl [&>img]:size-full [&>img]:object-cover ${size === "normal" ? "" : "sm:order-last"}`}>{media}</div> : null}
        <div className="folder-card-words flex min-w-0 flex-col gap-3">
          {eyebrow ? <div className="folder-card-eyebrow flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold">{eyebrow}</div> : null}
          <Heading className={`headline ${HEADLINE_SIZE[size]}`} lang={lang}>
            <Link href={href} className="folder-card-link decoration-2 underline-offset-4 outline-none group-hover:underline after:absolute after:inset-0 after:rounded-card">
              {title}
            </Link>
          </Heading>
          {text ? (
            <p className="folder-card-text line-clamp-3 max-w-prose" lang={lang}>
              {text}
            </p>
          ) : null}
        </div>
      </div>
      {footer ? <div className="folder-card-footer text-sm">{footer}</div> : null}
    </article>
  );
}
