import { createElement, useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useIsDark } from "@/lib/theme";
import { leafletHtml } from "./leaflet-html";
import type { MapViewProps } from "./map-types";
import { useMapBridge } from "./use-map-bridge";

/** The map in a web browser: the same Leaflet page as on a phone, inside an <iframe srcDoc>. */
export function MapView(props: MapViewProps) {
  const isDark = useIsDark();
  const frame = useRef<HTMLIFrameElement | null>(null);
  const [html] = useState(() => leafletHtml({ center: props.center ?? props.picker?.value, zoom: props.zoom, dark: isDark }));

  const post = useCallback((message: object) => {
    frame.current?.contentWindow?.postMessage(JSON.stringify(message), "*");
  }, []);
  const { receive } = useMapBridge(props, post);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.source !== frame.current?.contentWindow) return;
      receive(event.data);
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [receive]);

  return (
    <View style={[styles.holder, props.style]}>
      {createElement("iframe", {
        ref: frame,
        srcDoc: html,
        title: props.label,
        style: { border: 0, width: "100%", height: "100%", display: "block" },
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  holder: { overflow: "hidden" },
});
