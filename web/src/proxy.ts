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

const API = (process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1").replace(/\/$/, "");

/*
  Languages switched on in Admin › Settings › General, kept in memory for a minute so page visits don't each ask the API.
  If the API can't be reached, every language stays open.
*/
let enabledCache: { languages: string[]; until: number } | null = null;

async function enabledLanguages(): Promise<string[]> {
  if (enabledCache && enabledCache.until > Date.now()) return enabledCache.languages;
  let languages = ["en", "ms", "zh"];
  try {
    const response = await fetch(`${API}/settings/public`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(2000) });
    const list = response.ok ? ((await response.json()) as { data?: { general?: { enabled_locales?: unknown } } }).data?.general?.enabled_locales : null;
    if (Array.isArray(list)) languages = ["en", ...list.filter((l): l is string => l === "ms" || l === "zh")];
  } catch {
    /* keep every language open */
  }
  enabledCache = { languages, until: Date.now() + 60_000 };
  return languages;
}

export async function proxy(request: NextRequest) {
  const url = request.nextUrl;
  const { pathname } = url;

  if (pathname === "/en" || pathname.startsWith("/en/")) {
    url.pathname = pathname.slice(3) || "/";
    return NextResponse.redirect(url, 308);
  }

  // Bahasa Melayu (/ms) and Chinese (/zh) pages are served as they are, unless that language is switched off
  const prefixed = /^\/(ms|zh)(\/|$)/.exec(pathname);
  if (prefixed) {
    if ((await enabledLanguages()).includes(prefixed[1])) return NextResponse.next();
    url.pathname = pathname.slice(3) || "/";
    const response = NextResponse.redirect(url, 307);
    response.cookies.delete(COOKIE);
    return response;
  }

  const isPageVisit = request.method === "GET" && request.headers.get("sec-fetch-dest") === "document";
  const chosen = request.cookies.get(COOKIE)?.value;
  if (isPageVisit && (chosen === "ms" || chosen === "zh") && (await enabledLanguages()).includes(chosen)) {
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
