import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { fetchCategories, getArticles, type ArticleListItem } from "@/lib/api";
import { POLICY_PATHS, siteUrl } from "@/lib/seo";

const PAGE_SIZE = 50;
const MAX_PAGES = 1000;

/**
 * Walk every page of the public article listing. The public API only returns
 * PUBLISHED stories, and we defensively re-check the status before including
 * anything in the sitemap.
 */
async function fetchAllPublishedArticles(): Promise<ArticleListItem[]> {
  const articles: ArticleListItem[] = [];
  let page = 1;
  let totalPages = 1;

  do {
    const result = await getArticles({ page, limit: PAGE_SIZE, sort: "latest" });
    articles.push(...result.articles);
    totalPages = Math.min(result.meta?.totalPages ?? 1, MAX_PAGES);
    page += 1;
  } while (page <= totalPages);

  const seen = new Set<string>();
  return articles.filter((article) => {
    if (article.status !== "PUBLISHED" || seen.has(article.id)) return false;
    seen.add(article.id);
    return true;
  });
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const base = siteUrl();
  const now = new Date();

  const staticPaths: Array<{
    path: string;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority: number;
  }> = [
    { path: "", changeFrequency: "hourly", priority: 1 },
    { path: "/latest", changeFrequency: "hourly", priority: 0.9 },
    { path: "/featured", changeFrequency: "daily", priority: 0.8 },
    { path: "/about", changeFrequency: "monthly", priority: 0.5 },
    { path: "/contact", changeFrequency: "monthly", priority: 0.5 },
    { path: POLICY_PATHS.editorial, changeFrequency: "monthly", priority: 0.4 },
    { path: POLICY_PATHS.factChecking, changeFrequency: "monthly", priority: 0.4 },
    { path: POLICY_PATHS.corrections, changeFrequency: "monthly", priority: 0.4 },
    { path: "/privacy", changeFrequency: "yearly", priority: 0.3 },
    { path: "/terms", changeFrequency: "yearly", priority: 0.3 },
  ];

  const staticEntries: MetadataRoute.Sitemap = staticPaths.map((entry) => ({
    url: `${base}${entry.path}`,
    lastModified: now,
    changeFrequency: entry.changeFrequency,
    priority: entry.priority,
  }));

  try {
    const [articles, categories] = await Promise.all([
      fetchAllPublishedArticles(),
      fetchCategories(),
    ]);

    const articleEntries: MetadataRoute.Sitemap = articles.map((article) => ({
      url: `${base}/${article.slug}`,
      lastModified: article.updatedAt ? new Date(article.updatedAt) : undefined,
      changeFrequency: "daily",
      priority: 0.8,
    }));

    const categoryEntries: MetadataRoute.Sitemap = categories.map((category) => ({
      url: `${base}/${category.slug}`,
      lastModified: category.updatedAt ? new Date(category.updatedAt) : undefined,
      changeFrequency: "daily",
      priority: 0.7,
    }));

    const tags = new Map<string, string | undefined>();
    const authors = new Map<string, string | undefined>();
    for (const article of articles) {
      for (const tag of article.tags) {
        const current = tags.get(tag.slug);
        if (!current || article.updatedAt > current) tags.set(tag.slug, article.updatedAt);
      }
      const username = article.author.username;
      const currentAuthor = authors.get(username);
      if (!currentAuthor || article.updatedAt > currentAuthor) {
        authors.set(username, article.updatedAt);
      }
    }

    const tagEntries: MetadataRoute.Sitemap = Array.from(tags.entries()).map(
      ([slug, lastModified]) => ({
        url: `${base}/tag/${slug}`,
        lastModified: lastModified ? new Date(lastModified) : undefined,
        changeFrequency: "weekly",
        priority: 0.6,
      })
    );

    const authorEntries: MetadataRoute.Sitemap = Array.from(authors.entries()).map(
      ([username, lastModified]) => ({
        url: `${base}/author/${username}`,
        lastModified: lastModified ? new Date(lastModified) : undefined,
        changeFrequency: "weekly",
        priority: 0.5,
      })
    );

    return [
      ...staticEntries,
      ...articleEntries,
      ...categoryEntries,
      ...tagEntries,
      ...authorEntries,
    ];
  } catch (error) {
    console.error("Sitemap generation failed:", error);
    return staticEntries;
  }
}
