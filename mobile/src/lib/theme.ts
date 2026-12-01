import type { CategoryColor } from "@cendol/api-client";
import { useColorScheme } from "react-native";

/*
  Brand colours, copied from packages/ui/src/tokens.css (the website's Tailwind theme)
  so the app and the site look like the same paper. Keep the two in step.
*/
export const palette = {
  pandan: { 50: "#eef7f2", 100: "#d5ebde", 200: "#a9d6bd", 300: "#74bb95", 400: "#3f9a3a", 500: "#2b8a5f", 600: "#237a53", 700: "#1f6b4a", 800: "#18523a", 900: "#113a29", 950: "#0a2419" },
  marigold: { 50: "#fef8ec", 100: "#fcecc9", 200: "#f9d993", 300: "#f5c562", 400: "#f0b443", 500: "#d9971f", 600: "#b57716", 700: "#8f5a15", 800: "#6c4415", 900: "#4d3112" },
  gula: { 50: "#fbf4ee", 100: "#f3e2d2", 200: "#e6c3a2", 300: "#f3c98b", 400: "#c27c45", 500: "#9a5324", 600: "#7b3f1a", 700: "#643215", 800: "#4a2511", 900: "#33190b", 950: "#1f0f06" },
  satay: { 400: "#d8742c", 500: "#c8601f", 700: "#7d3210" },
  coconut: "#fffaf0",
  santan: { 50: "#faf8f5", 100: "#f2eee9", 200: "#e4ddd5", 300: "#cec4b8", 400: "#a89b8d", 500: "#847768", 600: "#685c50", 700: "#52483f", 800: "#3a332d", 900: "#26211d", 950: "#171411" },
  red: { 50: "#fef2f2", 200: "#fecaca", 300: "#fca5a5", 400: "#f87171", 700: "#b91c1c", 800: "#991b1b", 950: "#450a0a" },
  white: "#ffffff",
} as const;

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  link: string;
  primary: string;
  onPrimary: string;
  accent: string;
  onAccent: string;
  danger: string;
  dangerSurface: string;
  onDangerSurface: string;
  success: string;
  successSurface: string;
  onSuccessSurface: string;
  warningSurface: string;
  onWarningSurface: string;
  breaking: string;
}

const light: ThemeColors = {
  background: palette.santan[50],
  surface: palette.white,
  surfaceMuted: palette.santan[100],
  border: palette.santan[200],
  text: palette.gula[900],
  textMuted: palette.santan[600],
  textFaint: palette.santan[500],
  link: palette.pandan[700],
  primary: palette.gula[900],
  onPrimary: palette.coconut,
  accent: palette.pandan[700],
  onAccent: palette.white,
  danger: palette.red[700],
  dangerSurface: palette.red[50],
  onDangerSurface: palette.red[800],
  success: palette.pandan[700],
  successSurface: palette.pandan[50],
  onSuccessSurface: palette.pandan[800],
  warningSurface: palette.marigold[100],
  onWarningSurface: palette.marigold[900],
  breaking: palette.red[700],
};

const dark: ThemeColors = {
  background: palette.santan[950],
  surface: palette.santan[900],
  surfaceMuted: palette.santan[800],
  border: palette.santan[800],
  text: palette.coconut,
  textMuted: palette.santan[300],
  textFaint: palette.santan[400],
  link: palette.pandan[300],
  primary: palette.marigold[400],
  onPrimary: palette.gula[900],
  accent: palette.pandan[600],
  onAccent: palette.white,
  danger: palette.red[400],
  dangerSurface: palette.red[950],
  onDangerSurface: palette.red[200],
  success: palette.pandan[300],
  successSurface: palette.pandan[950],
  onSuccessSurface: palette.pandan[100],
  warningSurface: palette.marigold[900],
  onWarningSurface: palette.marigold[100],
  breaking: palette.red[700],
};

export const themes = { light, dark };

/** The colours for the phone's light or dark setting. */
export function useColors(): ThemeColors {
  return useColorScheme() === "dark" ? dark : light;
}

export function useIsDark(): boolean {
  return useColorScheme() === "dark";
}

/** Category / sector colour: chip background, chip text and a strong dot colour. */
export function toneFor(color: CategoryColor | null | undefined, isDark: boolean): { chip: string; chipText: string; dot: string; text: string } {
  switch (color ?? "pandan") {
    case "marigold":
      return isDark
        ? { chip: palette.marigold[900], chipText: palette.marigold[100], dot: palette.marigold[400], text: palette.marigold[300] }
        : { chip: palette.marigold[100], chipText: palette.marigold[800], dot: palette.marigold[400], text: palette.marigold[700] };
    case "gula":
      return isDark
        ? { chip: palette.gula[800], chipText: palette.gula[100], dot: palette.gula[700], text: palette.gula[300] }
        : { chip: palette.gula[100], chipText: palette.gula[800], dot: palette.gula[700], text: palette.gula[700] };
    case "satay":
      return isDark
        ? { chip: palette.gula[900], chipText: palette.satay[400], dot: palette.satay[500], text: palette.satay[400] }
        : { chip: palette.gula[50], chipText: palette.satay[700], dot: palette.satay[500], text: palette.satay[700] };
    case "santan":
      return isDark
        ? { chip: palette.santan[800], chipText: palette.santan[100], dot: palette.santan[500], text: palette.santan[300] }
        : { chip: palette.santan[100], chipText: palette.santan[700], dot: palette.santan[500], text: palette.santan[600] };
    default:
      return isDark
        ? { chip: palette.pandan[900], chipText: palette.pandan[100], dot: palette.pandan[600], text: palette.pandan[300] }
        : { chip: palette.pandan[100], chipText: palette.pandan[800], dot: palette.pandan[600], text: palette.pandan[700] };
  }
}

/** Fonts from the site: Nunito for headings, Figtree for reading. Loaded in the root layout. */
export const fonts = {
  displayBold: "Nunito_800ExtraBold",
  displayBlack: "Nunito_900Black",
  body: "Figtree_400Regular",
  bodySemibold: "Figtree_600SemiBold",
  bodyBold: "Figtree_700Bold",
} as const;

export const radius = { card: 16, control: 10, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
