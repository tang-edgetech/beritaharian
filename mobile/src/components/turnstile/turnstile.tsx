import { useEffect, useMemo, useRef, useState, type ComponentType, type Ref } from "react";
import { StyleSheet, View } from "react-native";
import { WebView, type WebViewMessageEvent, type WebViewProps } from "react-native-webview";
import { AppText } from "@/components/ui";
import { useLang, useT } from "@/i18n";
import { API_URL, SITE_URL } from "@/lib/config";
import { useColors, useIsDark } from "@/lib/theme";
import { TURNSTILE_SCRIPT, turnstileLanguage, type TurnstileProps } from "./turnstile-types";

// react-native-webview's class typing collapses its props to `never` with current TypeScript; same component, typed plainly
interface WebViewHandle {
  injectJavaScript: (script: string) => void;
}
const CheckWebView = WebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebViewHandle> }>;

/** A tiny page holding only the Turnstile widget. It posts the token back to the app. */
function turnstileHtml(siteKey: string, action: string | undefined, theme: "light" | "dark", background: string, language: string): string {
  const options = JSON.stringify({ sitekey: siteKey, action, theme, size: "flexible", language });
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>html,body{margin:0;padding:0;background:${background};overflow:hidden}#box{width:100%}</style></head>
<body><div id="box"></div>
<script>
  var widgetId = null;
  function send(m){ window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
  var options = ${options};
  options.callback = function(t){ send({ type: "token", token: t }); };
  options["expired-callback"] = function(){ send({ type: "token", token: null }); };
  options["timeout-callback"] = function(){ send({ type: "token", token: null }); };
  options["error-callback"] = function(){ send({ type: "token", token: null }); };
  window.cendolTurnstileLoaded = function(){ widgetId = turnstile.render("#box", options); send({ type: "ready" }); };
  window.cendolTurnstileReset = function(){ if (widgetId !== null) turnstile.reset(widgetId); };
</script>
<script src="${TURNSTILE_SCRIPT}&onload=cendolTurnstileLoaded" async onerror="send({type:'failed'})"></script>
</body></html>`;
}

/** The "are you a person" check on a phone: Cloudflare Turnstile inside a small WebView (see turnstile.web.tsx for browsers). */
export function Turnstile({ siteKey, action, onToken, resetSignal = 0 }: TurnstileProps) {
  const isDark = useIsDark();
  const colors = useColors();
  const webview = useRef<WebViewHandle>(null);
  const onTokenRef = useRef(onToken);
  const [failed, setFailed] = useState(false);
  const t = useT();
  const lang = useLang();
  // the same object between renders, so the WebView doesn't reload the page (and lose the token)
  const source = useMemo(
    () => ({ html: turnstileHtml(siteKey, action, isDark ? "dark" : "light", colors.surface, turnstileLanguage(lang)), baseUrl: SITE_URL || API_URL }),
    [siteKey, action, isDark, colors.surface, lang],
  );

  useEffect(() => {
    onTokenRef.current = onToken;
  }, [onToken]);

  useEffect(() => {
    if (resetSignal > 0) webview.current?.injectJavaScript("window.cendolTurnstileReset && window.cendolTurnstileReset(); true;");
  }, [resetSignal]);

  function receive(event: WebViewMessageEvent) {
    try {
      const message = JSON.parse(event.nativeEvent.data) as { type: string; token?: string | null };
      if (message.type === "token") onTokenRef.current(message.token ?? null);
      if (message.type === "failed") setFailed(true);
      if (message.type === "ready") setFailed(false);
    } catch {
      /* not ours */
    }
  }

  return (
    <View style={styles.holder} accessible={false}>
      {failed ? (
        <AppText variant="small" color={colors.danger} accessibilityRole="alert">
          {t("The check didn't load. Please check your connection and open this screen again.")}
        </AppText>
      ) : null}
      <CheckWebView
        key={`${siteKey}-${isDark ? "dark" : "light"}-${lang}`}
        ref={webview}
        // Turnstile checks the page's address against the site key's allowed sites, so the page claims the website's address
        source={source}
        originWhitelist={["*"]}
        onMessage={receive}
        onError={() => setFailed(true)}
        javaScriptEnabled
        scrollEnabled={false}
        setSupportMultipleWindows={false}
        applicationNameForUserAgent="CendolSatayApp/1.0"
        style={[styles.webview, { backgroundColor: colors.surface }]}
        accessibilityLabel={t("Quick check that you're a person")}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  holder: { gap: 6 },
  webview: { height: 72, width: "100%" },
});
