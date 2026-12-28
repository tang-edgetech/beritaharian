import type { AdminPopup, PopupFrequency, PopupLayout, PopupPage, PopupPosition, PopupSettings, PopupSize, PopupTransition, PopupTrigger } from "@cendol/api-client";

/** Settings for a new popup; the API fills the same defaults (Popup::DEFAULTS). */
export const POPUP_DEFAULTS: PopupSettings = {
  layout: "image_top",
  size: "md",
  position: "center",
  radius: 16,
  background: "#ffffff",
  text_color: "#2b1d14",
  button_color: "#1f7a4d",
  button_text_color: "#ffffff",
  overlay: 60,
  overlay_blur: false,
  close_style: "inside",
  transition: "fade_up",
  duration: 350,
  trigger: "delay",
  delay_seconds: 3,
  scroll_percent: 40,
  pageviews: 2,
  idle_seconds: 20,
  pages: "all",
  sections: [],
  include_paths: [],
  exclude_paths: [],
  devices: "all",
  audience: "all",
  languages: [],
  close_on_backdrop: true,
  close_on_esc: true,
  close_delay: 0,
  auto_close: 0,
  close_after_click: true,
  frequency: "period",
  storage: "local",
  period_value: 1,
  period_unit: "days",
  max_shows: 0,
  dont_show_again: false,
};

type Option<T> = { value: T; label: string; hint: string };

export const POPUP_LAYOUTS: Option<PopupLayout>[] = [
  { value: "image_top", label: "Picture on Top", hint: "Picture, then the words and a button." },
  { value: "image_left", label: "Picture Beside", hint: "Picture on the left, words on the right (stacks on phones)." },
  { value: "image", label: "Picture Only", hint: "A ready-made advert picture. The whole picture is the link." },
  { value: "text", label: "Words Only", hint: "A short notice with a button, no picture." },
];

export const POPUP_SIZES: Option<PopupSize>[] = [
  { value: "sm", label: "Small", hint: "About 320 px wide." },
  { value: "md", label: "Medium", hint: "About 450 px wide." },
  { value: "lg", label: "Large", hint: "About 640 px wide." },
  { value: "full", label: "Takeover", hint: "Nearly the whole screen." },
];

export const POPUP_POSITIONS: Option<PopupPosition>[] = [
  { value: "center", label: "Middle", hint: "" },
  { value: "top", label: "Top", hint: "" },
  { value: "bottom", label: "Bottom", hint: "" },
  { value: "bottom_left", label: "Bottom Left", hint: "" },
  { value: "bottom_right", label: "Bottom Right", hint: "" },
];

export const POPUP_CLOSE_STYLES: Option<PopupSettings["close_style"]>[] = [
  { value: "inside", label: "× on the Corner", hint: "A round close button inside the top corner." },
  { value: "outside", label: "× Outside", hint: "A white close button just outside the corner." },
  { value: "pill", label: "“Close” Button", hint: "A full-width Close button under the words." },
];

export const POPUP_TRANSITIONS: Option<PopupTransition>[] = [
  { value: "fade", label: "Fade", hint: "Gently appears." },
  { value: "fade_up", label: "Fade and Slide Up", hint: "Rises into place." },
  { value: "fade_down", label: "Fade and Slide Down", hint: "Drops into place." },
  { value: "fade_left", label: "Fade and Slide From Right", hint: "Slides in from the right." },
  { value: "fade_right", label: "Fade and Slide From Left", hint: "Slides in from the left." },
  { value: "pop", label: "Pop In", hint: "Grows from small with a little spring." },
  { value: "popout", label: "Pop Out", hint: "Comes towards the reader, from big down to size." },
  { value: "bounce", label: "Bounce", hint: "Springs up with a bounce." },
  { value: "flip", label: "Flip Down", hint: "Flips down like a card." },
  { value: "blur", label: "Blur In", hint: "Comes into focus." },
  { value: "none", label: "No Movement", hint: "Shows at once." },
];

export const POPUP_TRIGGERS: Option<PopupTrigger>[] = [
  { value: "load", label: "Straight Away", hint: "As soon as the page opens." },
  { value: "delay", label: "After a Few Seconds", hint: "Lets the reader see the page first." },
  { value: "scroll", label: "After Scrolling", hint: "Once they have read part of the page." },
  { value: "exit", label: "When Leaving", hint: "Computers: the pointer heads for the tabs. Phones: a quick scroll back up." },
  { value: "pageviews", label: "After a Few Pages", hint: "Only for readers who keep browsing." },
  { value: "idle", label: "When Idle", hint: "After they stop scrolling or typing for a while." },
];

export const POPUP_PAGES: { value: PopupPage; label: string }[] = [
  { value: "home", label: "Home" },
  { value: "news", label: "News and Topics" },
  { value: "events", label: "Events" },
  { value: "business", label: "Business" },
  { value: "places", label: "Area Pages" },
  { value: "map", label: "Map" },
  { value: "alerts", label: "Alerts and Reports" },
  { value: "search", label: "Search" },
  { value: "account", label: "Account Pages" },
];

export const POPUP_FREQUENCIES: Option<PopupFrequency>[] = [
  { value: "always", label: "Every Page", hint: "Nothing is kept in the browser. Shows on every page it fits. Use sparingly." },
  { value: "session", label: "Once per Visit", hint: "Shows again the next time they open the site." },
  { value: "period", label: "Again After a While", hint: "Shows again after the time you set." },
  { value: "once", label: "Only Once", hint: "Never again in that browser." },
];

export const POPUP_STATE: Record<AdminPopup["state"], { label: string; tone: "good" | "warning" | "neutral" }> = {
  live: { label: "Showing", tone: "good" },
  scheduled: { label: "Scheduled", tone: "warning" },
  ended: { label: "Ended", tone: "neutral" },
  off: { label: "Off", tone: "neutral" },
};

export const labelOf = <T extends string>(options: Option<T>[], value: T) => options.find((o) => o.value === value)?.label ?? value;

/** "After 3 seconds", "At 40% of the page"… for the list. */
export function triggerSummary(s: PopupSettings): string {
  switch (s.trigger) {
    case "load":
      return "Straight away";
    case "delay":
      return `After ${s.delay_seconds} ${s.delay_seconds === 1 ? "second" : "seconds"}`;
    case "scroll":
      return `At ${s.scroll_percent}% of the page`;
    case "exit":
      return "When leaving";
    case "pageviews":
      return `From page ${s.pageviews} of a visit`;
    case "idle":
      return `After ${s.idle_seconds} seconds idle`;
  }
}

export function frequencySummary(s: PopupSettings): string {
  const cap = s.max_shows ? `, up to ${s.max_shows}×` : "";
  switch (s.frequency) {
    case "always":
      return `Every page${cap}`;
    case "session":
      return `Once per visit${cap}`;
    case "once":
      return "Only once";
    case "period":
      return `Once every ${s.period_value === 1 ? s.period_unit.replace(/s$/, "") : `${s.period_value} ${s.period_unit}`}${cap}`;
  }
}

export const tapRate = (p: Pick<AdminPopup, "clicks" | "views">) => (p.views ? `${((p.clicks / p.views) * 100).toFixed(1)}%` : "–");
