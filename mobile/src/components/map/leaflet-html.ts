import type { CategoryColor } from "@cendol/api-client";
import { currentLang, t } from "@/i18n";
import { MELAKA_CENTER } from "@/lib/format";
import { palette } from "@/lib/theme";

/*
  The free OpenStreetMap map (Leaflet), as one small HTML page.
  On a phone it runs inside react-native-webview; on the web inside an <iframe srcDoc>.
  The app and the page talk with small JSON messages:
    app -> map: { __cendol: true, type: "state", pins, selectedId, picker, user, fit }
                { __cendol: true, type: "focus", latitude, longitude, zoom }
    map -> app: { type: "ready" } | { type: "select", id } | { type: "pick", latitude, longitude }
  No Google key is needed. Same tiles and attribution as packages/map on the website.
*/

export interface MapPinData {
  id: string;
  latitude: number;
  longitude: number;
  /** read out and shown above the pin when tapped */
  label: string;
  tone?: CategoryColor | null;
}

export interface MapPointData {
  latitude: number;
  longitude: number;
}

export interface MapState {
  pins: MapPinData[];
  selectedId: string | null;
  /** when set, tapping the map drops a draggable pin (report form) */
  picker: { value: MapPointData | null } | null;
  user: MapPointData | null;
  fit: boolean;
}

export type MapMessage = { type: "ready" } | { type: "select"; id: string } | { type: "pick"; latitude: number; longitude: number };

const TONES: Record<CategoryColor, string> = {
  pandan: palette.pandan[600],
  marigold: palette.marigold[400],
  gula: palette.gula[700],
  satay: palette.satay[500],
  santan: palette.santan[500],
};

export function leafletHtml(options: { center?: MapPointData | null; zoom?: number; dark: boolean }): string {
  const center = options.center ?? MELAKA_CENTER;
  const zoom = options.zoom ?? MELAKA_CENTER.zoom;
  const ui = options.dark
    ? { bg: palette.santan[900], text: palette.coconut, border: palette.santan[700] }
    : { bg: palette.white, text: palette.gula[900], border: palette.santan[200] };
  return `<!doctype html>
<html lang="${currentLang()}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin="">
<style>
  html, body, #map { height: 100%; margin: 0; padding: 0; background: ${palette.santan[200]}; }
  body { font-family: -apple-system, "Segoe UI", Roboto, sans-serif; -webkit-tap-highlight-color: transparent; }
  .map-pin { position: relative; display: block; width: 28px; height: 28px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); border: 2px solid #fff; box-shadow: 0 2px 6px rgba(0,0,0,.35); }
  .map-pin-dot { position: absolute; top: 8px; left: 8px; width: 8px; height: 8px; border-radius: 50%; background: #fff; }
  .map-pin.is-selected { width: 36px; height: 36px; border-width: 3px; }
  .map-pin.is-selected .map-pin-dot { top: 11px; left: 11px; width: 10px; height: 10px; }
  .map-pin.is-picker { background: ${palette.red[700]}; }
  .map-user { width: 16px; height: 16px; border-radius: 50%; background: #2f6fb5; border: 3px solid #fff; box-shadow: 0 0 0 6px rgba(47,111,181,.25); }
  .leaflet-tooltip.map-tooltip { background: ${ui.bg}; color: ${ui.text}; border-color: ${ui.border}; font-weight: 600; }
  .leaflet-bar a { background: ${ui.bg}; color: ${ui.text}; border-color: ${ui.border}; }
  .leaflet-control-attribution { font-size: 10px; }
</style>
</head>
<body>
<div id="map" role="application" aria-label="${t("Map").replace(/"/g, "&quot;")}"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""></script>
<script>
(function () {
  var TONES = ${JSON.stringify(TONES)};
  function send(message) {
    var text = JSON.stringify(message);
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(text);
    else if (window.parent && window.parent !== window) window.parent.postMessage(text, "*");
  }
  if (!window.L) { document.getElementById("map").innerHTML = '<p style="padding:16px;font:14px sans-serif">The map needs an internet connection.</p>'; return; }
  var map = L.map("map", { zoomControl: true, attributionControl: true }).setView([${center.latitude}, ${center.longitude}], ${zoom});
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
  var pinLayer = L.layerGroup().addTo(map);
  var userMarker = null, pickerMarker = null, pickerOn = false, lastPinsKey = "";

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function icon(tone, selected, extra) {
    return L.divIcon({ className: "", html: '<span class="map-pin' + (selected ? " is-selected" : "") + (extra || "") + '" style="background:' + (TONES[tone] || TONES.marigold) + '"><span class="map-pin-dot"></span></span>', iconSize: selected ? [36, 36] : [28, 28], iconAnchor: selected ? [4, 40] : [4, 31], tooltipAnchor: [12, -30] });
  }

  function drawPins(state) {
    pinLayer.clearLayers();
    state.pins.forEach(function (pin) {
      var selected = pin.id === state.selectedId;
      var marker = L.marker([pin.latitude, pin.longitude], { icon: icon(pin.tone, selected), title: pin.label, keyboard: true, zIndexOffset: selected ? 1000 : 0 });
      marker.bindTooltip(esc(pin.label), { direction: "top", className: "map-tooltip" });
      marker.on("click", function () { send({ type: "select", id: pin.id }); });
      pinLayer.addLayer(marker);
      if (selected) { marker.openTooltip(); if (!map.getBounds().contains([pin.latitude, pin.longitude])) map.panTo([pin.latitude, pin.longitude]); }
    });
    var key = state.pins.map(function (p) { return p.id; }).join(",");
    if (state.fit && key !== lastPinsKey && state.pins.length) {
      if (state.pins.length === 1) map.setView([state.pins[0].latitude, state.pins[0].longitude], Math.max(map.getZoom(), 16));
      else map.fitBounds(L.latLngBounds(state.pins.map(function (p) { return [p.latitude, p.longitude]; })), { padding: [36, 36], maxZoom: 16 });
    }
    lastPinsKey = key;
  }

  function setPicker(value) {
    if (!value) { if (pickerMarker) { map.removeLayer(pickerMarker); pickerMarker = null; } return; }
    if (!pickerMarker) {
      pickerMarker = L.marker([value.latitude, value.longitude], { icon: icon("satay", true, " is-picker"), draggable: true, title: ${JSON.stringify(t("Where it happened"))} }).addTo(map);
      pickerMarker.on("dragend", function () { var p = pickerMarker.getLatLng(); send({ type: "pick", latitude: round(p.lat), longitude: round(p.lng) }); });
    } else {
      pickerMarker.setLatLng([value.latitude, value.longitude]);
    }
  }
  function round(n) { return Math.round(n * 1e6) / 1e6; }

  map.on("click", function (e) { if (pickerOn) send({ type: "pick", latitude: round(e.latlng.lat), longitude: round(e.latlng.lng) }); });

  function receive(message) {
    if (!message || !message.__cendol) return;
    if (message.type === "state") {
      drawPins(message);
      pickerOn = !!message.picker;
      setPicker(message.picker ? message.picker.value : null);
      if (message.user) {
        if (!userMarker) userMarker = L.marker([message.user.latitude, message.user.longitude], { icon: L.divIcon({ className: "", html: '<span class="map-user"></span>', iconSize: [16, 16], iconAnchor: [8, 8] }), title: ${JSON.stringify(t("You are here"))}, interactive: false }).addTo(map);
        else userMarker.setLatLng([message.user.latitude, message.user.longitude]);
      } else if (userMarker) { map.removeLayer(userMarker); userMarker = null; }
    } else if (message.type === "focus") {
      map.flyTo([message.latitude, message.longitude], message.zoom || Math.max(map.getZoom(), 15), { duration: 0.6 });
    }
  }
  window.__cendolReceive = receive;
  window.addEventListener("message", function (event) { try { receive(typeof event.data === "string" ? JSON.parse(event.data) : event.data); } catch (e) {} });
  send({ type: "ready" });
})();
</script>
</body>
</html>`;
}
