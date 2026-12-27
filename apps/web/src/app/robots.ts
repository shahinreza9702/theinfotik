import type { MetadataRoute } from "next";
import { connection } from "next/server";
import {
  SITE_NEWS_SITEMAP_PATH,
  SITE_SITEMAP_PATH,
  newsSitemapEnabled,
  siteUrl,
} from "@/lib/seo";

export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  const base = siteUrl();
  const sitemaps = [`${base}${SITE_SITEMAP_PATH}`];
  if (newsSitemapEnabled()) sitemaps.push(`${base}${SITE_NEWS_SITEMAP_PATH}`);

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          "/account",
          "/api",
          "/login",
          "/register",
          "/search",
        ],
      },
    ],
    sitemap: sitemaps,
    host: base,
  };
}
