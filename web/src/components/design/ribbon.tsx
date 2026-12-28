import { BOLD_TONE, type BoldTone } from "@/components/design/tones";
import { Fragment } from "react";

export interface RibbonTape {
  words: string[];
  tone: BoldTone;
}

/** Enough repeats to cross a very wide screen; screen readers hear the words once. */
const COPIES = [0, 1, 2, 3, 4];

/**
 * One or two crossed tapes of short words across the page, standing still. A decoration for Home, Events and
 * campaigns: never on alerts, where nothing may distract from safety information.
 * The space between the tapes grows with the screen, so they cross at the edge without hiding each other's words.
 */
export function Ribbon({ tapes, className = "" }: { tapes: [RibbonTape] | [RibbonTape, RibbonTape]; className?: string }) {
  return (
    <div className={`ribbon overflow-hidden py-6 ${className}`}>
      {tapes.map((tape, index) => (
        <div key={index} className={`ribbon-tape relative -mx-4 flex justify-center py-2.5 text-sm font-extrabold whitespace-nowrap sm:text-base ${index ? "mt-[calc(1.75vw-0.5rem)] rotate-1" : "-rotate-1"} ${BOLD_TONE[tape.tone]}`}>
          {COPIES.map((copy) => (
            <p key={copy} className="shrink-0" aria-hidden={copy === 2 ? undefined : true}>
              {tape.words.map((word) => (
                <Fragment key={word}>
                  <span>{word}</span>
                  <span className="mx-4" aria-hidden>
                    ✦
                  </span>
                </Fragment>
              ))}
            </p>
          ))}
        </div>
      ))}
    </div>
  );
}
