import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import {
  ApiError,
  ArticleDetail,
  getArticleBySlug,
  getCategoryBySlug,
  getCommentsForArticle,
  getPublicAdvertisements,
} from "@/lib/api";
import {
  DEFAULT_ROBOTS,
  SITE_DESCRIPTION,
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
    if (!track) return await getArticleBySlug(slug, { track: false });

    const requestHeaders = await headers();
    const purpose = `${requestHeaders.get("purpose") ?? ""} ${requestHeaders.get("sec-purpose") ?? ""}`.toLowerCase();
    const isPrefetch =
      requestHeaders.get("next-router-prefetch") === "1" ||
      requestHeaders.get("next-router-segment-prefetch") !== null ||
      purpose.includes("prefetch") ||
      purpose.includes("prerender");

    const viewerHeaders: Record<string, string> = {};
    const userAgent = requestHeaders.get("user-agent");
    if (userAgent) viewerHeaders["x-viewer-user-agent"] = userAgent;
    const forwardedIp = requestHeaders.get("x-forwarded-for") || requestHeaders.get("x-real-ip");
    if (forwardedIp) viewerHeaders["x-viewer-ip"] = forwardedIp;

    return await getArticleBySlug(slug, { track: !isPrefetch, viewerHeaders });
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

  let article: ArticleDetail | null = null;
  try {
    article = await resolveSlug(slug, false);
  } catch {
    return buildFallbackPageMetadata({
      title: humanizeSlug(slug) || "Story",
      path: `/${slug}`,
    });
  }

  if (article) {
    const articleUrl = `${siteUrl()}/${article.canonicalSlug || article.slug}`;
    const canonical = article.canonicalUrl || articleUrl;
    const title = article.seoTitle || article.title;
    const description = article.seoDescription || article.excerpt || SITE_DESCRIPTION;
    const authorUrl = `${siteUrl()}/author/${article.author.username}`;
    const published = article.publishedAt || article.createdAt;
    const imageUrl = article.coverImage?.url || article.imageUrl;
    const images = imageUrl
      ? [
          {
            url: imageUrl,
            width: article.coverImage?.width ?? undefined,
            height: article.coverImage?.height ?? undefined,
            alt:
              article.coverImage?.alt ||
              article.coverImage?.altText ||
              article.imageAlt ||
              article.title,
          },
        ]
      : undefined;
    const tags = article.tags.map((tag) => tag.name);

    return {
      title,
      description,
      keywords: normalizeKeywords(
        tags.length > 0 ? [...tags, article.category.name, ...SITE_KEYWORDS] : [article.category.name, ...SITE_KEYWORDS]
      ),
      authors: [{ name: article.author.name, url: authorUrl }],
      creator: article.author.name,
      publisher: SITE_NAME,
      category: article.category.name,
      alternates: buildAlternates(canonical),
      robots: DEFAULT_ROBOTS,
      ...buildSocialMetadata({
        title: withSiteName(title),
        description,
        url: canonical,
        type: "article",
        images,
        article: {
          publishedTime: published,
          modifiedTime: article.updatedAt,
          authors: [authorUrl],
          section: article.category.name,
          tags,
        },
      }),
    };
  }

  let category: Awaited<ReturnType<typeof getCategoryBySlug>> = null;
  try {
    category = await getCategoryBySlug(slug, { limit: 1 });
  } catch {
    return buildFallbackPageMetadata({
      title: humanizeSlug(slug) || "Category",
      path: `/${slug}`,
    });
  }

  if (category) {
    const title = category.category.name;
    const description =
      category.category.description ||
      `Latest ${title} news and analysis from ${SITE_NAME}.`;
    const url = `${siteUrl()}/${category.category.slug}`;
    const images = category.category.imageUrl
      ? [{ url: category.category.imageUrl, alt: title }]
      : undefined;
    return {
      title,
      description,
      keywords: normalizeKeywords([title, `${title} news`, ...SITE_KEYWORDS]),
      alternates: buildAlternates(url),
      robots: DEFAULT_ROBOTS,
      ...buildSocialMetadata({
        title: withSiteName(title),
        description,
        url,
        type: "website",
        images,
      }),
    };
  }

  return { title: "Not Found", robots: { index: false, follow: false } };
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
    const [comments, advertisements] = await Promise.all([
      getCommentsForArticle(article.id),
      getPublicAdvertisements(),
    ]);
    return <ArticleView article={article} comments={comments} advertisements={advertisements} />;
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


