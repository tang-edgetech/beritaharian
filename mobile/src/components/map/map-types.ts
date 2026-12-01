import type { StyleProp, ViewStyle } from "react-native";
import type { MapPinData, MapPointData } from "./leaflet-html";

export interface MapViewProps {
  /** what the map shows, for screen readers, e.g. "Map of places" */
  label: string;
  pins?: MapPinData[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  /** tap the map to drop a pin (report form) */
  picker?: { value: MapPointData | null; onChange: (point: MapPointData) => void };
  /** move the map here (near me, use my location) */
  focus?: (MapPointData & { zoom?: number; at: number }) | null;
  userLocation?: MapPointData | null;
  /** zoom to show every pin when the pin list changes */
  fitToPins?: boolean;
  center?: MapPointData | null;
  zoom?: number;
  style?: StyleProp<ViewStyle>;
}

export type { MapPinData, MapPointData };
