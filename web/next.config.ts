import type { NextConfig } from "next";

/*
  Security headers on every page, including a Content-Security-Policy that only lets the page talk to
  this site, the API (and its photos), OpenStreetMap tiles and the Cloudflare "I am human" check.
  Next.js puts small inline scripts in each page, so scripts allow 'unsafe-inline' (nonces would turn off
  page caching); everything else is limited to known hosts. Add a CDN or analytics host with
  NEXT_PUBLIC_CSP_EXTRA_HOSTS (space separated) instead of editing this file.
*/
const isDev = process.env.NODE_ENV !== "production";
const origin = (url: string | undefined) => {
  try {
    return url ? new URL(url).origin : "";
  } catch {
    return "";
  }
};
const api = origin(process.env.NEXT_PUBLIC_API_URL);
// HTTPS-only rules (upgrade every request, remember HTTPS for a year) only when the site really runs on HTTPS:
// a plain-http preview such as http://cendolsatay.local would otherwise be pushed to an https:// that does not exist.
const httpsOnly = !isDev && (!api || api.startsWith("https://"));
const extra = process.env.NEXT_PUBLIC_CSP_EXTRA_HOSTS ?? "";
const turnstile = "https://challenges.cloudflare.com";
const tiles = "https://tile.openstreetmap.org https://*.tile.openstreetmap.org";
// Google Maps photos for places linked to Google (shown with the photographer's credit)
const googlePhotos = "https://*.googleusercontent.com";
// Analytics and ad pixels switched on in Admin › Settings › Extra (Google Analytics / Tag Manager, Meta, TikTok, Clarity)
const trackers =
  "https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://connect.facebook.net https://www.facebook.com https://analytics.tiktok.com https://*.tiktok.com https://www.clarity.ms https://*.clarity.ms";

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${isDev ? "'unsafe-eval'" : ""} ${turnstile} ${trackers} ${extra}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${api} ${tiles} ${googlePhotos} ${trackers} ${extra}`,
  `media-src 'self' blob: ${api} ${extra}`,
  "font-src 'self' data:",
  `connect-src 'self' ${api} ${turnstile} ${trackers} ${isDev ? "ws: wss:" : ""} ${extra}`,
  `frame-src ${turnstile} https://www.googletagmanager.com`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  ...(httpsOnly ? ["upgrade-insecure-requests"] : []),
]
  .map((directive) => directive.replace(/\s+/g, " ").trim())
  .join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(self)" },
  ...(!httpsOnly ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]),
];

/*
  Addresses that moved. /places is archived, not deleted: its pages are still in app/[lang]/places, and every /places link
  is forwarded to the business, its category or the map. These forwards are temporary (307) on purpose. To bring Places
  back, delete archivedPlaces, put Places back in the menus (site-menu.tsx, site-client.tsx) and in sitemap.ts.
*/
const archivedPlaces = [
  ["/places", "/map/list"],
  ["/places/add", "/business/add"],
  ["/places/:sector", "/business/category/:sector"],
  ["/places/:sector/:slug", "/business/:slug"],
  ["/places/:sector/:slug/:page(reviews|write-review|claim|add-photos)", "/business/:slug/:page"],
  ["/business/category", "/business"],
];
/** Owner tools used to live at /business/{26-character id}/…; old emails and bookmarks still land in the right place. */
const OWNER_ID = ":id([0-9a-hjkmnp-tv-z]{26})";
const movedForGood = [[`/business/${OWNER_ID}/:rest*`, "/my-business/:id/:rest*"]];

/** Each rule for the English address and for its /ms and /zh copies. */
const everyLanguage = (rules: string[][], permanent: boolean) =>
  rules.flatMap(([source, destination]) => [
    { source, destination, permanent },
    { source: `/:lang(ms|zh)${source}`, destination: `/:lang${destination}`, permanent },
  ]);

/** The other name people try for their account. */
const otherNames = [["/profile", "/account"]];

const nextConfig: NextConfig = {
  async redirects() {
    return [...everyLanguage(movedForGood, true), ...everyLanguage(archivedPlaces, false), ...everyLanguage(otherNames, false)];
  },
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  transpilePackages: ["@cendol/ui", "@cendol/api-client", "@cendol/map"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
