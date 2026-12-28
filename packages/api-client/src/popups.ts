import type { BannerAction, MediaItem, TranslatedLocale } from "./types";

/** Landing popups (GET /public/popups, /admin/popups). One opens per page: the highest priority one that fits. */
export type PopupLayout = "image" | "image_top" | "image_left" | "text";
export type PopupSize = "sm" | "md" | "lg" | "full";
export type PopupPosition = "center" | "top" | "bottom" | "bottom_left" | "bottom_right";
export type PopupCloseStyle = "inside" | "outside" | "pill";
export type PopupTransition = "none" | "fade" | "fade_up" | "fade_down" | "fade_left" | "fade_right" | "pop" | "popout" | "flip" | "bounce" | "blur";
export type PopupTrigger = "load" | "delay" | "scroll" | "exit" | "pageviews" | "idle";
export type PopupPage = "home" | "news" | "business" | "places" | "map" | "alerts" | "events" | "search" | "account";
export type PopupFrequency = "always" | "session" | "period" | "once";

export interface PopupSettings {
  layout: PopupLayout;
  size: PopupSize;
  position: PopupPosition;
  /** corner rounding in pixels */
  radius: number;
  background: string;
  text_color: string;
  button_color: string;
  button_text_color: string;
  /** backdrop darkness, 0–90 (%) */
  overlay: number;
  overlay_blur: boolean;
  close_style: PopupCloseStyle;
  transition: PopupTransition;
  /** milliseconds */
  duration: number;
  trigger: PopupTrigger;
  delay_seconds: number;
  scroll_percent: number;
  pageviews: number;
  idle_seconds: number;
  pages: "all" | "choose";
  sections: PopupPage[];
  /** extra page addresses it shows on, "*" at the end matches the rest ("/places/*") */
  include_paths: string[];
  exclude_paths: string[];
  devices: "all" | "mobile" | "desktop";
  audience: "all" | "signed_out" | "signed_in";
  /** empty = every language */
  languages: ("en" | "ms" | "zh")[];
  close_on_backdrop: boolean;
  close_on_esc: boolean;
  /** seconds before the close button shows */
  close_delay: number;
  /** seconds before it closes by itself; 0 = never */
  auto_close: number;
  close_after_click: boolean;
  /** always: every page, nothing kept. session: once per visit. period: again after period_value period_unit. once: only once. */
  frequency: PopupFrequency;
  storage: "local" | "cookie";
  period_value: number;
  period_unit: "minutes" | "hours" | "days";
  /** most times one reader sees it; 0 = no limit (needs storage) */
  max_shows: number;
  /** offer a "Don't show this again" link */
  dont_show_again: boolean;
}

export interface PublicPopup {
  id: string;
  title: string | null;
  body: string | null;
  button_label: string | null;
  image: MediaItem | null;
  action: BannerAction;
  href: string | null;
  is_sponsored: boolean;
  priority: number;
  settings: PopupSettings;
  ends_at: string | null;
}

export interface AdminPopup {
  id: string;
  name: string;
  business: { id: number; name: string; slug: string } | null;
  title: string | null;
  body: string | null;
  button_label: string | null;
  image: MediaItem | null;
  action_type: BannerAction;
  action_value: string | null;
  action_message: string | null;
  href: string | null;
  is_sponsored: boolean;
  is_active: boolean;
  state: "live" | "scheduled" | "ended" | "off";
  starts_at: string | null;
  ends_at: string | null;
  priority: number;
  settings: PopupSettings;
  views: number;
  clicks: number;
  closes: number;
  created_at: string | null;
  /** detail endpoint only */
  translations?: Partial<Record<TranslatedLocale, { title: string | null; body: string | null; button_label: string | null }>>;
}
