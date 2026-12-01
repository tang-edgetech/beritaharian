import { NextResponse, type NextRequest } from "next/server";

/*
  Language routing for the public site.
    /news/food       → English (served from app/[lang] with lang = "en")
    /ms/news/food    → Bahasa Melayu
    /en/news/food    → redirected to /news/food, so each page has one English address
  A reader who picked Bahasa Melayu (the "lang" cookie set by the language switcher) is sent to the
  /ms address when they open a plain link, e.g. one shared on WhatsApp. Search engines never carry the
  cookie, so they always see both languages at their own addresses.
*/

const COOKIE = "lang";

export function proxy(request: NextRequest) {
  const url = request.nextUrl;
  const { pathname } = url;

  if (pathname === "/en" || pathname.startsWith("/en/")) {
    url.pathname = pathname.slice(3) || "/";
    return NextResponse.redirect(url, 308);
  }

  if (pathname === "/ms" || pathname.startsWith("/ms/")) {
    return NextResponse.next();
  }

  const isPageVisit = request.method === "GET" && request.headers.get("sec-fetch-dest") === "document";
  if (isPageVisit && request.cookies.get(COOKIE)?.value === "ms") {
    url.pathname = pathname === "/" ? "/ms" : `/ms${pathname}`;
    return NextResponse.redirect(url, 307);
  }

  url.pathname = pathname === "/" ? "/en" : `/en${pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Everything except Next's own files, the API route, files with an extension (images, sitemap.xml, robots.txt) and the brand folder.
  matcher: ["/((?!_next|api/|brand/|favicon.ico|.*\\.[a-zA-Z0-9]+$).*)"],
};
