import { router } from "expo-router";
import { siteLink } from "./config";
import { openLink } from "./links";

/**
 * The app screen for a website address (/news/traffic/flood-closes-road → /news/flood-closes-road), or null when the
 * app has no such screen. Banners and staff links are written as website paths, so the app turns them into its own.
 */
export function appRouteFor(path: string): string | null {
  const clean = path.split(/[?#]/)[0].replace(/^\/(ms|zh)(?=\/|$)/, "") || "/";
  const parts = clean.split("/").filter(Boolean).map(decodeURIComponent);
  const enc = encodeURIComponent;
  const [first, second, third] = parts;
  if (!first) return "/";
  if (first === "news") {
    if (third) return `/news/${enc(third)}`;
    if (second) return `/news/section/${enc(second)}`;
    return "/";
  }
  if (first === "business" && !second) return "/news/section/business";
  // a business's page on the website is this app's place screen; the lists and forms open on the website
  if (first === "business" && second && !["add", "category", "directory"].includes(second)) return `/places/${enc(second)}`;
  if (first === "topics" && second) return `/news/topic/${enc(second)}`;
  if (first === "places") return third ? `/places/${enc(third)}` : "/map";
  if (first === "map") return "/map";
  if (first === "alerts") return second ? `/alerts/${enc(second)}` : "/alerts";
  if (first === "report") return "/report";
  if (first === "search") return "/search";
  return null;
}

/** Opens a link from staff content: our own pages in the app where it can, the rest in the phone's browser or app. */
export function openContentLink(href: string) {
  if (href.startsWith("/")) {
    const route = appRouteFor(href);
    if (route) {
      router.push(route);
      return;
    }
    const site = siteLink(href);
    if (site) void openLink(site);
    return;
  }
  void openLink(href);
}
