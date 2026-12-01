import { useCallback, useRef, useState, type ComponentType, type Ref } from "react";
import { StyleSheet, View } from "react-native";
import { WebView, type WebViewMessageEvent, type WebViewProps } from "react-native-webview";
import { API_URL, SITE_URL } from "@/lib/config";
import { useIsDark } from "@/lib/theme";
import { leafletHtml } from "./leaflet-html";
import type { MapViewProps } from "./map-types";
import { useMapBridge } from "./use-map-bridge";

// react-native-webview's class typing collapses its props to `never` with current TypeScript; this is the same component, typed plainly
interface WebViewHandle {
  injectJavaScript: (script: string) => void;
}
const MapWebView = WebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebViewHandle> }>;

/** The map on a phone: Leaflet + OpenStreetMap inside a WebView (see map-view.web.tsx for the browser). */
export function MapView(props: MapViewProps) {
  const isDark = useIsDark();
  const webview = useRef<WebViewHandle>(null);
  // the page is built once; later changes travel as messages
  const [html] = useState(() => leafletHtml({ center: props.center ?? props.picker?.value, zoom: props.zoom, dark: isDark }));

  const post = useCallback((message: object) => {
    webview.current?.injectJavaScript(`window.__cendolReceive && window.__cendolReceive(${JSON.stringify(message)}); true;`);
  }, []);
  const { receive } = useMapBridge(props, post);

  return (
    <View style={[styles.holder, props.style]} accessibilityLabel={props.label}>
      <MapWebView
        ref={webview}
        // OpenStreetMap's tile servers want to know which site asks for tiles
        source={{ html, baseUrl: SITE_URL || API_URL }}
        originWhitelist={["*"]}
        onMessage={(event: WebViewMessageEvent) => receive(event.nativeEvent.data)}
        javaScriptEnabled
        scrollEnabled={false}
        setSupportMultipleWindows={false}
        applicationNameForUserAgent="CendolSatayApp/1.0"
        style={styles.webview}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  holder: { overflow: "hidden" },
  webview: { flex: 1, backgroundColor: "transparent" },
});
