import { connection } from "next/server";
import { getArticles } from "@/lib/api";
import {
  SITE_DESCRIPTION,
  SITE_EMAIL,
  SITE_LANGUAGE,
  SITE_NAME,
  SITE_RSS_PATH,
  SITE_TITLE_DEFAULT,
  absoluteUrl,
  siteUrl,
  xmlEscape,
} from "@/lib/seo";

function cdata(value: string): string {
  return `<![CDATA[${value.replace(/]]>/g, "]]]]><![CDATA[>")}]]>`;
}

export async function GET() {
  await connection();
  const base = siteUrl();
  let articles: Awaited<ReturnType<typeof getArticles>>["articles"] = [];

  try {
    const result = await getArticles({ limit: 50, sort: "latest" });
    articles = result.articles.filter((article) => article.status === "PUBLISHED");
  } catch (error) {
    console.error("RSS feed generation failed:", error);
  }

  const latestDate = articles.find((article) => article.updatedAt)?.updatedAt;
  const items = articles
    .map((article) => {
      const url = `${base}/${article.slug}`;
      const pubDate = new Date(article.publishedAt || article.createdAt);
      const description =
        article.excerpt ||
        article.seoDescription ||
        `${article.title} — ${SITE_NAME}`;
      const categories = [article.category.name, ...article.tags.map((tag) => tag.name)]
        .filter(Boolean)
        .map((name) => `      <category>${cdata(name)}</category>`)
        .join("\n");

      return [
        "    <item>",
        `      <title>${xmlEscape(article.title)}</title>`,
        `      <link>${xmlEscape(url)}</link>`,
        `      <guid isPermaLink="true">${xmlEscape(url)}</guid>`,
        `      <pubDate>${Number.isNaN(pubDate.getTime()) ? new Date().toUTCString() : pubDate.toUTCString()}</pubDate>`,
        `      <dc:creator>${cdata(article.author.name)}</dc:creator>`,
        categories,
        `      <description>${cdata(description)}</description>`,
        "    </item>",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  const lastBuildDate = latestDate
    ? new Date(latestDate).toUTCString()
    : new Date().toUTCString();

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${xmlEscape(SITE_TITLE_DEFAULT)}</title>
    <link>${xmlEscape(`${base}/`)}</link>
    <atom:link href="${xmlEscape(absoluteUrl(SITE_RSS_PATH))}" rel="self" type="application/rss+xml" />
    <description>${xmlEscape(SITE_DESCRIPTION)}</description>
    <language>${xmlEscape(SITE_LANGUAGE)}</language>
    <lastBuildDate>${xmlEscape(lastBuildDate)}</lastBuildDate>
    <managingEditor>${xmlEscape(`${SITE_EMAIL} (${SITE_NAME})`)}</managingEditor>
    <webMaster>${xmlEscape(`${SITE_EMAIL} (${SITE_NAME})`)}</webMaster>
    <image>
      <url>${xmlEscape(absoluteUrl("/icon.svg"))}</url>
      <title>${xmlEscape(SITE_TITLE_DEFAULT)}</title>
      <link>${xmlEscape(`${base}/`)}</link>
    </image>
${items}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=600, stale-while-revalidate=86400",
    },
  });
}
