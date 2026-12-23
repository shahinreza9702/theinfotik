import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ApiError, getTagBySlug, siteUrl } from "@/lib/api";
import ListingView from "@/components/article/ListingView";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  try {
    const result = await getTagBySlug(slug, { limit: 1 });
    if (result) {
      const title = `#${result.tag.name}`;
      const description = result.tag.description || `Articles tagged ${result.tag.name} on TheInfotik.`;
      const url = `${siteUrl()}/tag/${result.tag.slug}`;
      return {
        title,
        description,
        alternates: { canonical: url },
        openGraph: { type: "website", title, description, url, siteName: "TheInfotik" },
        twitter: { card: "summary", title, description },
      };
    }
  } catch {
    // fall through
  }
  return { title: "Tag" };
}

async function TagContent({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: SearchParams;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(first(sp.page) ?? "1", 10) || 1);
  const sort = ["latest", "oldest", "popular", "title"].includes(first(sp.sort) ?? "")
    ? (first(sp.sort) as string)
    : "latest";

  let result;
  try {
    result = await getTagBySlug(slug, { page, limit: 12, sort });
  } catch {
    return (
      <div className="empty-state">
        <h1>Unable to load this tag</h1>
        <p>Please try again shortly.</p>
      </div>
    );
  }
  if (!result) notFound();

  const { tag, articles, meta } = result;
  return (
    <ListingView
      eyebrow="Tag"
      title={`#${tag.name}`}
      description={tag.description || `Browse stories tagged ${tag.name}.`}
      basePath={`/tag/${tag.slug}`}
      articles={articles}
      page={meta?.page ?? page}
      totalPages={meta?.totalPages ?? 2}
      sort={sort}
      featured
      emptyMessage="No published articles with this tag yet."
    />
  );
}

export default function TagPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: SearchParams;
}) {
  return (
    <main className="site-main">
      <div className="container">
        <Suspense fallback={<div className="page-loading" role="status"><div className="skeleton skeleton--title" /><span className="sr-only">Loading tag…</span></div>}>
          <TagContent params={params} searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
