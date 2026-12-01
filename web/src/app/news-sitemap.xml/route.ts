import { getNewsSitemap, SITE_URL } from "@/lib/site-info";

/** /news-sitemap.xml: stories from the last two days in Google News format (needed once the site is in Google News). */
export async function GET() {
  const items = await getNewsSitemap();
  const escape = (value: string) =>
    value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

  const entries = items
    .map(
      (item) => `  <url>
    <loc>${escape(`${SITE_URL}/news/${item.category ?? "local"}/${item.slug}`)}</loc>
    <news:news>
      <news:publication><news:name>Cendol Satay</news:name><news:language>en</news:language></news:publication>
      <news:publication_date>${escape(item.published_at)}</news:publication_date>
      <news:title>${escape(item.title)}</news:title>
    </news:news>
  </url>`,
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${entries}
</urlset>
`;

  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}
