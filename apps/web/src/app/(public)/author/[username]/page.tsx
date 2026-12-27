import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getAuthorByUsername } from "@/lib/api";
import {
  DEFAULT_ROBOTS,
  SITE_KEYWORDS,
  SITE_NAME,
  buildAlternates,
  buildFallbackPageMetadata,
  buildSocialMetadata,
  humanizeSlug,
  normalizeKeywords,
  siteUrl,
  withSiteName,
} from "@/lib/seo";
import ListingView from "@/components/article/ListingView";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const { username } = await params;
  let result: Awaited<ReturnType<typeof getAuthorByUsername>> = null;
  try {
    result = await getAuthorByUsername(username, { limit: 1 });
  } catch {
    return buildFallbackPageMetadata({
      title: humanizeSlug(username) || "Author",
      path: `/author/${username}`,
    });
  }

  if (!result) {
    return { title: "Author Not Found", robots: { index: false, follow: false } };
  }

  const title = result.author.name;
  const description =
    result.author.bio || `Stories by ${result.author.name} on ${SITE_NAME}.`;
  const url = `${siteUrl()}/author/${result.author.username}`;
  const images = result.author.avatarUrl
    ? [{ url: result.author.avatarUrl, alt: result.author.name }]
    : undefined;
  return {
    title,
    description,
    keywords: normalizeKeywords([
      result.author.name,
      `${result.author.name} articles`,
      ...SITE_KEYWORDS,
    ]),
    alternates: buildAlternates(url),
    robots: DEFAULT_ROBOTS,
    ...buildSocialMetadata({
      title: withSiteName(title),
      description,
      url,
      type: "profile",
      profile: { username: result.author.username },
      images,
    }),
  };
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
