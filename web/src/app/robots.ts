import type { MetadataRoute } from "next";
import { ALLOW_INDEXING, SITE_URL } from "@/lib/site-info";

/**
 * /robots.txt. Only the live site (NEXT_PUBLIC_ALLOW_INDEXING=true) lets search engines in,
 * so a staging copy never shows up in Google. Personal and form pages are always left out.
 */
export default function robots(): MetadataRoute.Robots {
  if (!ALLOW_INDEXING) {
    return { rules: [{ userAgent: "*", disallow: "/" }] };
  }
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/account",
          "/my-business",
          "/login",
          "/register",
          "/verify",
          "/two-factor",
          "/forgot-password",
          "/reset-password",
          "/report",
          "/search",
          "/business/add",
          "/business/*/claim",
          "/business/*/write-review",
          "/business/*/add-photos",
          "/api/",
        ],
      },
    ],
    sitemap: [`${SITE_URL}/sitemap.xml`, `${SITE_URL}/news-sitemap.xml`],
    host: SITE_URL,
  };
}
