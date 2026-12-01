import { useCallback, useEffect, useRef, useState } from "react";
import type { MapMessage, MapState } from "./leaflet-html";
import type { MapViewProps } from "./map-types";

/**
 * Keeps the Leaflet page in step with the props: sends the pins / picker / user position whenever they change,
 * and a "focus" move when asked. Messages wait until the page says it is ready.
 */
export function useMapBridge(props: MapViewProps, post: (message: object) => void) {
  const [ready, setReady] = useState(false);
  const { pins, selectedId, picker, userLocation, fitToPins, focus, onSelect } = props;
  const pickerValue = picker?.value ?? null;
  const hasPicker = Boolean(picker);

  const handlers = useRef({ onSelect, onPick: picker?.onChange });
  useEffect(() => {
    handlers.current = { onSelect, onPick: picker?.onChange };
  });

  useEffect(() => {
    if (!ready) return;
    const state: MapState & { __cendol: true; type: "state" } = {
      __cendol: true,
      type: "state",
      pins: pins ?? [],
      selectedId: selectedId ?? null,
      picker: hasPicker ? { value: pickerValue } : null,
      user: userLocation ?? null,
      fit: Boolean(fitToPins),
    };
    post(state);
  }, [ready, pins, selectedId, hasPicker, pickerValue, userLocation, fitToPins, post]);

  useEffect(() => {
    if (!ready || !focus) return;
    post({ __cendol: true, type: "focus", latitude: focus.latitude, longitude: focus.longitude, zoom: focus.zoom });
  }, [ready, focus, post]);

  const receive = useCallback((raw: unknown) => {
    let message: MapMessage | null = null;
    try {
      message = typeof raw === "string" ? (JSON.parse(raw) as MapMessage) : (raw as MapMessage);
    } catch {
      return;
    }
    if (!message || typeof message !== "object") return;
    if (message.type === "ready") setReady(true);
    else if (message.type === "select") handlers.current.onSelect?.(message.id);
    else if (message.type === "pick") handlers.current.onPick?.({ latitude: message.latitude, longitude: message.longitude });
  }, []);

  return { receive, ready };
}
