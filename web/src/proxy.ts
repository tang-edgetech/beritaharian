import { NextResponse, type NextRequest } from "next/server";

/*
  Language routing for the public site.
    /news/food       → English (served from app/[lang] with lang = "en")
    /ms/news/food    → Bahasa Melayu
    /zh/news/food    → Simplified Chinese
    /en/news/food    → redirected to /news/food, so each page has one English address
  A reader who picked Bahasa Melayu or Chinese (the "lang" cookie set by the language switcher) is sent to the
  /ms (or /zh) address when they open a plain link, e.g. one shared on WhatsApp. Search engines never carry the
  cookie, so they always see every language at their own addresses.
*/

const COOKIE = "lang";

export function proxy(request: NextRequest) {
  const url = request.nextUrl;
  const { pathname } = url;

  if (pathname === "/en" || pathname.startsWith("/en/")) {
    url.pathname = pathname.slice(3) || "/";
    return NextResponse.redirect(url, 308);
  }

  // Bahasa Melayu (/ms) and Chinese (/zh) pages are served as they are
  if (/^\/(ms|zh)(\/|$)/.test(pathname)) {
    return NextResponse.next();
  }

  const isPageVisit = request.method === "GET" && request.headers.get("sec-fetch-dest") === "document";
  const chosen = request.cookies.get(COOKIE)?.value;
  if (isPageVisit && (chosen === "ms" || chosen === "zh")) {
    url.pathname = pathname === "/" ? `/${chosen}` : `/${chosen}${pathname}`;
    return NextResponse.redirect(url, 307);
  }

  url.pathname = pathname === "/" ? "/en" : `/en${pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Everything except Next's own files, the API route, files with an extension (images, sitemap.xml, robots.txt) and the brand folder.
  matcher: ["/((?!_next|api/|brand/|favicon.ico|.*\\.[a-zA-Z0-9]+$).*)"],
};
