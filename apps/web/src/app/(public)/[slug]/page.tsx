import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import {
  ApiError,
  ArticleDetail,
  getArticleBySlug,
  getCategoryBySlug,
  getCommentsForArticle,
  siteUrl,
} from "@/lib/api";
import ArticleView from "@/components/article/ArticleView";
import ListingView from "@/components/article/ListingView";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parseListParams(params: { page?: string; sort?: string }) {
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const sort = ["latest", "oldest", "popular", "title"].includes(params.sort ?? "") ? params.sort! : "latest";
  return { page, sort };
}

async function resolveSlug(slug: string, track: boolean): Promise<ArticleDetail | null> {
  try {
    return await getArticleBySlug(slug, { track });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const article = await resolveSlug(slug, false);
    if (article) {
      const canonical = article.canonicalUrl || `${siteUrl()}/${article.canonicalSlug || article.slug}`;
      const title = article.seoTitle || article.title;
      const description = article.seoDescription || article.excerpt || undefined;
      const images = article.coverImage?.url ? [{ url: article.coverImage.url, alt: article.imageAlt }] : undefined;
      return {
        title,
        description,
        alternates: { canonical },
        openGraph: {
          type: "article",
          title,
          description,
          url: canonical,
          siteName: "TheInfotik",
          publishedTime: article.publishedAt ?? undefined,
          modifiedTime: article.updatedAt,
          authors: [article.author.name],
          section: article.category.name,
          tags: article.tags.map((tag) => tag.name),
          images,
        },
        twitter: {
          card: "summary_large_image",
          title,
          description,
          images: images?.map((image) => image.url),
        },
      };
    }

    const category = await getCategoryBySlug(slug, { limit: 1 });
    if (category) {
      const title = category.category.name;
      const description = category.category.description || `Latest ${title} news and analysis from TheInfotik.`;
      const url = `${siteUrl()}/${category.category.slug}`;
      return {
        title,
        description,
        alternates: { canonical: url },
        openGraph: {
          type: "website",
          title,
          description,
          url,
          siteName: "TheInfotik",
          images: category.category.imageUrl ? [{ url: category.category.imageUrl }] : undefined,
        },
        twitter: { card: "summary_large_image", title, description },
      };
    }
  } catch {
    // API unavailable during metadata generation — fall back to generic metadata.
  }
  return { title: "Not Found" };
}

async function SlugContent({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: SearchParams;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  let article: ArticleDetail | null = null;
  try {
    article = await resolveSlug(slug, true);
  } catch {
    return (
      <div className="empty-state">
        <h1>Unable to load this page</h1>
        <p>The news service is temporarily unavailable. Please try again shortly.</p>
      </div>
    );
  }

  if (article) {
    if (article.canonicalSlug && article.canonicalSlug !== slug) {
      permanentRedirect(`/${article.canonicalSlug}`);
    }
    const comments = await getCommentsForArticle(article.id);
    return <ArticleView article={article} comments={comments} />;
  }

  const { page, sort } = parseListParams({ page: first(sp.page), sort: first(sp.sort) });
  let categoryData;
  try {
    categoryData = await getCategoryBySlug(slug, { page, limit: 12, sort });
  } catch {
    return (
      <div className="empty-state">
        <h1>Unable to load this page</h1>
        <p>The news service is temporarily unavailable. Please try again shortly.</p>
      </div>
    );
  }
  if (!categoryData) notFound();

  const { category, articles, meta } = categoryData;
  return (
    <ListingView
      eyebrow="Category"
      title={category.name}
      description={category.description}
      imageUrl={category.imageUrl}
      basePath={`/${category.slug}`}
      articles={articles}
      page={meta?.page ?? page}
      totalPages={meta?.totalPages ?? 1}
      sort={sort}
      featured
    />
  );
}

function SlugLoading() {
  return (
    <div className="page-loading" role="status">
      <div className="skeleton skeleton--title" />
      <div className="skeleton skeleton--hero" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export default function SlugPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: SearchParams;
}) {
  return (
    <main className="site-main">
      <div className="container">
        <Suspense fallback={<SlugLoading />}>
          <SlugContent params={params} searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}


