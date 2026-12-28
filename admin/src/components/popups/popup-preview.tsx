"use client";

import { Button } from "@/components/ui/button";
import type { PopupSettings } from "@cendol/api-client";
import { PopupView, type PopupContent, type PopupPhase } from "@cendol/ui/popup";
import { Monitor, RotateCcw, Smartphone } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

const LABELS = { close: "Close", sponsored: "Sponsored", button: "Find out more", neverAgain: "Don't show this again", dialog: "Advertisement" };

/**
 * A pretend page with the popup on it, using the same component and styles as the website.
 * It plays the transition whenever the look or transition changes, and on "Play Again".
 */
export function PopupPreview({ content, settings, hasLink }: { content: PopupContent; settings: PopupSettings; hasLink: boolean }) {
  const [device, setDevice] = useState<"phone" | "computer">("phone");
  const [phase, setPhase] = useState<PopupPhase>("open");
  const timers = useRef<number[]>([]);

  const play = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    setPhase("leave");
    const out = settings.transition === "none" ? 0 : settings.duration;
    timers.current.push(
      window.setTimeout(() => {
        setPhase("enter");
        timers.current.push(window.setTimeout(() => setPhase("open"), 60));
      }, out + 250),
    );
  }, [settings.transition, settings.duration]);

  // replay when the way it moves or where it sits changes
  const motionKey = `${settings.transition}|${settings.duration}|${settings.position}|${settings.size}|${settings.layout}|${device}`;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    play();
  }, [motionKey, play]);

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  return (
    <section className="popup-preview panel-card flex flex-col gap-3" aria-label="Preview">
      <div className="flex items-center justify-between gap-2">
        <h2 className="panel-card-title">Preview</h2>
        <div className="flex items-center gap-1">
          <Button type="button" size="icon" variant={device === "phone" ? "secondary" : "ghost"} onClick={() => setDevice("phone")} aria-label="Preview on a phone" title="Preview on a phone" aria-pressed={device === "phone"}>
            <Smartphone />
          </Button>
          <Button type="button" size="icon" variant={device === "computer" ? "secondary" : "ghost"} onClick={() => setDevice("computer")} aria-label="Preview on a computer" title="Preview on a computer" aria-pressed={device === "computer"}>
            <Monitor />
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={play}>
            <RotateCcw />
            Play Again
          </Button>
        </div>
      </div>
      <div className={`popup-preview-screen relative mx-auto w-full overflow-hidden rounded-lg border bg-muted ${device === "phone" ? "aspect-[9/16] max-w-72" : "aspect-[16/10]"}`}>
        <div className="popup-preview-page flex flex-col gap-2 p-3" aria-hidden>
          <div className="h-5 w-1/3 rounded bg-muted-foreground/20" />
          <div className="aspect-video w-full rounded bg-muted-foreground/10" />
          <div className="h-3 w-5/6 rounded bg-muted-foreground/20" />
          <div className="h-3 w-2/3 rounded bg-muted-foreground/20" />
          <div className="h-3 w-3/4 rounded bg-muted-foreground/20" />
        </div>
        {/* the website's own popup, scaled down to fit the preview */}
        <div className={`popup-preview-stage absolute inset-0 origin-top-left ${device === "phone" ? "" : "h-[200%] w-[200%] scale-50"}`}>
          <PopupView
            content={content}
            look={settings}
            phase={phase}
            href={hasLink ? "#preview" : null}
            contained
            onClose={play}
            onAction={(e) => e.preventDefault()}
            onNeverAgain={settings.dont_show_again ? play : undefined}
            labels={LABELS}
            footnote={settings.auto_close > 0 ? `Closes in ${settings.auto_close} s` : undefined}
          />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Tap × or “Play Again” to watch it come in. The close button waits and timers run on the real site only.</p>
    </section>
  );
}
