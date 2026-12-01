import { createElement, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { AppText } from "@/components/ui";
import { useLang, useT } from "@/i18n";
import { useColors, useIsDark } from "@/lib/theme";
import { TURNSTILE_SCRIPT, turnstileLanguage, type TurnstileProps } from "./turnstile-types";

/*
  The "are you a person" check in a web browser: Cloudflare's script is loaded once into the page and the
  widget rendered straight into a <div> (an iframe with srcDoc has no real address, which Turnstile refuses).
*/

interface TurnstileApi {
  render: (container: HTMLElement, options: Record<string, unknown>) => string | undefined;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
}

const win = globalThis as unknown as { turnstile?: TurnstileApi };
let scriptPromise: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (win.turnstile) return Promise.resolve(win.turnstile);
  if (!scriptPromise) {
    scriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = TURNSTILE_SCRIPT;
      script.async = true;
      script.onload = () => (win.turnstile ? resolve(win.turnstile) : reject(new Error("Turnstile missing")));
      script.onerror = () => {
        scriptPromise = null;
        script.remove();
        reject(new Error("Turnstile failed to load"));
      };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

export function Turnstile({ siteKey, action, onToken, resetSignal = 0 }: TurnstileProps) {
  const isDark = useIsDark();
  const colors = useColors();
  const box = useRef<HTMLDivElement | null>(null);
  const widget = useRef<string | null>(null);
  const onTokenRef = useRef(onToken);
  const [failed, setFailed] = useState(false);
  const t = useT();
  const lang = useLang();
  const theme = isDark ? "dark" : "light";

  useEffect(() => {
    onTokenRef.current = onToken;
  }, [onToken]);

  useEffect(() => {
    let live = true;
    loadTurnstile()
      .then((turnstile) => {
        if (!live || !box.current) return;
        widget.current =
          turnstile.render(box.current, {
            sitekey: siteKey,
            action,
            theme,
            size: "flexible",
            language: turnstileLanguage(lang),
            callback: (token: string) => onTokenRef.current(token),
            "expired-callback": () => onTokenRef.current(null),
            "timeout-callback": () => onTokenRef.current(null),
            "error-callback": () => onTokenRef.current(null),
          }) ?? null;
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
      if (widget.current && win.turnstile) win.turnstile.remove(widget.current);
      widget.current = null;
    };
  }, [siteKey, action, theme, lang]);

  useEffect(() => {
    if (resetSignal > 0 && widget.current && win.turnstile) win.turnstile.reset(widget.current);
  }, [resetSignal]);

  return (
    <View style={{ gap: 6 }}>
      {failed ? (
        <AppText variant="small" color={colors.danger} accessibilityRole="alert">
          {t("The check didn't load. Please check your connection, then refresh the page.")}
        </AppText>
      ) : null}
      {createElement("div", { ref: box, className: "turnstile-box", "aria-label": t("Quick check that you're a person"), style: { minHeight: 65, width: "100%", maxWidth: 400 } })}
    </View>
  );
}
