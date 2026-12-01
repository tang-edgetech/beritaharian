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
const extra = process.env.NEXT_PUBLIC_CSP_EXTRA_HOSTS ?? "";
const turnstile = "https://challenges.cloudflare.com";
const tiles = "https://tile.openstreetmap.org https://*.tile.openstreetmap.org";

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${isDev ? "'unsafe-eval'" : ""} ${turnstile} ${extra}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${api} ${tiles} ${extra}`,
  `media-src 'self' blob: ${api} ${extra}`,
  "font-src 'self' data:",
  `connect-src 'self' ${api} ${turnstile} ${isDev ? "ws: wss:" : ""} ${extra}`,
  `frame-src ${turnstile}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
]
  .map((directive) => directive.replace(/\s+/g, " ").trim())
  .join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(self)" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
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
