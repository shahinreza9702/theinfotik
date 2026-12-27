import type { Metadata } from "next";
import { Suspense } from "react";
import { getArticles } from "@/lib/api";
import { buildStaticPageMetadata } from "@/lib/seo";
import ListingView from "@/components/article/ListingView";

export const metadata: Metadata = buildStaticPageMetadata({
  title: "Latest News",
  description:
    "The latest news and updates from Bangladesh and around the world, newest first.",
  path: "/latest",
  keywords: ["latest news", "breaking news", "Bangladesh news", "world news"],
});

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function LatestContent({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(first(sp.page) ?? "1", 10) || 1);
  const sort = ["latest", "oldest", "popular", "title"].includes(first(sp.sort) ?? "")
    ? (first(sp.sort) as string)
    : "latest";
  let result: Awaited<ReturnType<typeof getArticles>> | null = null;
  try { result = await getArticles({ page, limit: 12, sort }); } catch {
    return (
      <div className="empty-state">
        <h1>Unable to load the latest news</h1>
        <p>Please try again shortly.</p>
      </div>
    );
  }
  const { articles, meta } = result;
  return (
    <ListingView
      eyebrow="Newsroom"
      title="Latest News"
      description="Every recently published story from TheInfotik, newest first."
      basePath="/latest"
      articles={articles}
      page={meta?.page ?? page}
      totalPages={meta?.totalPages ?? 1}
      sort={sort}
      featured
    />
  );
}

export default function LatestPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="site-main">
      <div className="container">
        <Suspense fallback={<div className="page-loading" role="status"><div className="skeleton skeleton--title" /><span className="sr-only">Loading latest news…</span></div>}>
          <LatestContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
