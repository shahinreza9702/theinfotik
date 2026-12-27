import type { Metadata } from "next";
import { Suspense } from "react";
import { getArticles } from "@/lib/api";
import { buildStaticPageMetadata } from "@/lib/seo";
import ListingView from "@/components/article/ListingView";

export const metadata: Metadata = buildStaticPageMetadata({
  title: "Featured Stories",
  description:
    "Editor's picks, investigations and featured reporting from The Infotik.",
  path: "/featured",
  keywords: ["featured stories", "editor's picks", "investigations", "in-depth reporting"],
});

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function FeaturedContent({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(first(sp.page) ?? "1", 10) || 1);
  const sort = ["latest", "oldest", "popular", "title"].includes(first(sp.sort) ?? "")
    ? (first(sp.sort) as string)
    : "latest";
  let result: Awaited<ReturnType<typeof getArticles>> | null = null;
  try { result = await getArticles({ page, limit: 12, sort, featured: true }); } catch {
    return (
      <div className="empty-state">
        <h1>Unable to load featured stories</h1>
        <p>Please try again shortly.</p>
      </div>
    );
  }
  const { articles, meta } = result;
  return (
    <ListingView
      eyebrow="Editor's Picks"
      title="Featured Stories"
      description="In-depth reporting and the stories our editors think matter most right now."
      basePath="/featured"
      articles={articles}
      page={meta?.page ?? page}
      totalPages={meta?.totalPages ?? 1}
      sort={sort}
      featured
      emptyMessage="No featured stories yet."
    />
  );
}

export default function FeaturedPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="site-main">
      <div className="container">
        <Suspense fallback={<div className="page-loading" role="status"><div className="skeleton skeleton--title" /><span className="sr-only">Loading featured stories…</span></div>}>
          <FeaturedContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
