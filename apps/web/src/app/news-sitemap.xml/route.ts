import { connection } from "next/server";
import { getArticles } from "@/lib/api";
import {
  SITE_LANGUAGE,
  SITE_NAME,
  newsSitemapEnabled,
  siteUrl,
  xmlEscape,
} from "@/lib/seo";

const GOOGLE_NEWS_WINDOW_MS = 48 * 60 * 60 * 1000;
const MAX_ITEMS = 1000;

export async function GET() {
  await connection();
  if (!newsSitemapEnabled()) {
    return new Response("Not Found", { status: 404 });
  }

  const base = siteUrl();
  let entries = "";

  try {
    const cutoff = Date.now() - GOOGLE_NEWS_WINDOW_MS;
    const recent = [];
    let page = 1;
    let totalPages = 1;

    do {
      const result = await getArticles({ page, limit: 50, sort: "latest" });
      for (const article of result.articles) {
        if (article.status !== "PUBLISHED") continue;
        const date = new Date(article.publishedAt || article.createdAt);
        if (!Number.isNaN(date.getTime()) && date.getTime() >= cutoff) {
          recent.push({ article, date });
        }
      }
      totalPages = Math.min(result.meta?.totalPages ?? 1, 20);
      page += 1;
    } while (page <= totalPages && recent.length < MAX_ITEMS);

    entries = recent
      .slice(0, MAX_ITEMS)
      .map(({ article, date }) => {
        const url = `${base}/${article.slug}`;
        return [
          "  <url>",
          `    <loc>${xmlEscape(url)}</loc>`,
          "    <news:news>",
          "      <news:publication>",
          `        <news:name>${xmlEscape(SITE_NAME)}</news:name>`,
          `        <news:language>${xmlEscape(SITE_LANGUAGE)}</news:language>`,
          "      </news:publication>",
          `      <news:publication_date>${date.toISOString()}</news:publication_date>`,
          `      <news:title>${xmlEscape(article.title)}</news:title>`,
          "    </news:news>",
          "  </url>",
        ].join("\n");
      })
      .join("\n");
  } catch (error) {
    console.error("Google News sitemap generation failed:", error);
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${entries}
</urlset>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=86400",
    },
  });
}
