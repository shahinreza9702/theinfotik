import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getAuthorByUsername, siteUrl } from "@/lib/api";
import ListingView from "@/components/article/ListingView";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const { username } = await params;
  try {
    const result = await getAuthorByUsername(username, { limit: 1 });
    if (result) {
      const title = result.author.name;
      const description = result.author.bio || `Stories by ${result.author.name} on TheInfotik.`;
      const url = `${siteUrl()}/author/${result.author.username}`;
      return {
        title,
        description,
        alternates: { canonical: url },
        openGraph: {
          type: "profile",
          title,
          description,
          url,
          siteName: "TheInfotik",
          images: result.author.avatarUrl ? [{ url: result.author.avatarUrl }] : undefined,
        },
        twitter: { card: "summary", title, description },
      };
    }
  } catch {
    // fall through
  }
  return { title: "Author" };
}

async function AuthorContent({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: SearchParams;
}) {
  const { username } = await params;
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(first(sp.page) ?? "1", 10) || 1);
  const sort = ["latest", "oldest", "popular", "title"].includes(first(sp.sort) ?? "")
    ? (first(sp.sort) as string)
    : "latest";

  let result;
  try {
    result = await getAuthorByUsername(username, { page, limit: 12, sort });
  } catch {
    return (
      <div className="empty-state">
        <h1>Unable to load this author</h1>
        <p>Please try again shortly.</p>
      </div>
    );
  }
  if (!result) notFound();

  const { author, articles, meta } = result;
  return (
    <ListingView
      eyebrow="Author"
      title={author.name}
      description={author.bio || `Read the latest stories by ${author.name}.`}
      imageUrl={author.avatarUrl}
      basePath={`/author/${author.username}`}
      articles={articles}
      page={meta?.page ?? page}
      totalPages={meta?.totalPages ?? 1}
      sort={sort}
      emptyMessage="This author has not published any stories yet."
    />
  );
}

export default function AuthorPage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: SearchParams;
}) {
  return (
    <main className="site-main">
      <div className="container">
        <Suspense fallback={<div className="page-loading" role="status"><div className="skeleton skeleton--title" /><span className="sr-only">Loading author…</span></div>}>
          <AuthorContent params={params} searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
