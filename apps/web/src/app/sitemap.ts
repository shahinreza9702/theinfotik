import type { MetadataRoute } from "next";
import { fetchCategories, getArticles, getPublicSettings, getTagBySlug, siteUrl } from "@/lib/api";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const staticPaths = [
    "",
    "/about",
    "/contact",
    "/privacy",
    "/terms",
    "/latest",
    "/featured",
    "/search",
  ];

  const staticEntries: MetadataRoute.Sitemap = staticPaths.map((path) => ({
    url: `${base}${path}` || base,
    lastModified: new Date(),
    changeFrequency: path === "" || path === "/latest" ? "hourly" : "monthly",
    priority: path === "" ? 1 : 0.5,
  }));

  try {
    const [articlesResult, categories, settings] = await Promise.all([
      getArticles({ limit: 50, sort: "latest" }),
      fetchCategories(),
      getPublicSettings(),
    ]);

    const articleEntries: MetadataRoute.Sitemap = articlesResult.articles.map((article) => ({
      url: `${base}/${article.slug}`,
      lastModified: article.updatedAt ? new Date(article.updatedAt) : undefined,
      changeFrequency: "daily",
      priority: 0.8,
      ...(article.publishedAt ? { news: { title: article.title, publication_date: article.publishedAt, publication: { name: "TheInfotik" } } } : {}),
    }));

    const categoryEntries: MetadataRoute.Sitemap = categories.map((category) => ({
      url: `${base}/${category.slug}`,
      lastModified: category.updatedAt ? new Date(category.updatedAt) : undefined,
      changeFrequency: "daily",
      priority: 0.7,
    }));

    const tagSlugs = new Set<string>();
    for (const article of articlesResult.articles) {
      for (const tag of article.tags) tagSlugs.add(tag.slug);
    }
    const tagEntries: MetadataRoute.Sitemap = Array.from(tagSlugs).map((slug) => ({
      url: `${base}/tag/${slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    }));

    void getTagBySlug;
    return [...staticEntries, ...articleEntries, ...categoryEntries, ...tagEntries];
  } catch {
    // Keep a valid sitemap even when the API is temporarily unreachable.
    return staticEntries;
  }
}
