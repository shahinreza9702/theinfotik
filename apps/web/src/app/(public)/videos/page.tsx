import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { apiFetch, getArticles, type ArticleListItem, type Category } from "@/lib/api";
import {
  DEFAULT_ROBOTS,
  SITE_NAME,
  buildAlternates,
  buildSocialMetadata,
  siteUrl,
  withSiteName,
} from "@/lib/seo";
import Pagination from "@/components/article/Pagination";
import VideoCategoryFilter from "@/components/home/VideoCategoryFilter";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const sp = await searchParams;
  const categoryId = String(sp.category ?? "");
  const title = categoryId ? `Videos | ${SITE_NAME}` : `Latest Videos | ${SITE_NAME}`;
  const description = categoryId
    ? "Published video stories from across the newsroom, filtered by category."
    : "Watch the latest video stories from The Infotik newsroom.";

  return {
    title,
    description,
    keywords: ["video", "latest videos", SITE_NAME],
    alternates: buildAlternates(`${siteUrl()}/videos`),
    robots: DEFAULT_ROBOTS,
    ...buildSocialMetadata({
      title: withSiteName(title),
      description,
      url: `${siteUrl()}/videos`,
      type: "website",
    }),
  };
}

async function VideosContent({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(String(sp.page ?? "1"), 10) || 1);
  const limit = 12;
  const category = String(sp.category ?? "");

  let articles: ArticleListItem[] = [];
  let totalPages = 1;
  let categories: Category[] = [];

  try {
    const [result, categoriesPayload] = await Promise.all([
      getArticles({
        contentType: "VIDEO",
        category: category || undefined,
        page,
        limit,
        sort: "latest",
      }),
      apiFetch<Category[]>("/categories?all=1"),
    ]);
    articles = result.articles;
    totalPages = result.meta?.totalPages ?? 1;
    categories = categoriesPayload.data;
  } catch {
    return (
      <div className="empty-state">
        <h1>Unable to load videos</h1>
        <p>The news service is temporarily unavailable. Please try again shortly.</p>
      </div>
    );
  }

  if (articles.length === 0 && page > 1) notFound();

  const extraQuery = category ? { category } : {};

  return (
    <div className="listing-page">
      <header className="listing-header">
        <div>
          <span className="listing-header__eyebrow">Video</span>
          <h1 className="listing-header__title">Latest Videos</h1>
          <p className="listing-header__description">
            Published video stories from across the newsroom.
          </p>
        </div>
        <div className="listing-toolbar__filter">
          <VideoCategoryFilter categories={categories} currentCategory={category || null} />
        </div>
      </header>

      <div className="listing-toolbar">
        <span className="listing-toolbar__count">
          {totalPages > 1
            ? `Page ${page} of ${totalPages}`
            : `${articles.length} video${articles.length === 1 ? "" : "s"}`}
        </span>
        {articles.length > 0 && (
          <nav className="sort-links" aria-label="Sort videos">
            <span>Sort:</span>
            {["latest", "popular", "oldest"].map((option) => {
              const params = new URLSearchParams();
              if (category) params.set("category", category);
              if (option !== "latest") params.set("sort", option);
              const qs = params.toString();
              return (
                <Link
                  key={option}
                  className={`sort-links__link ${option === "latest" ? "is-active" : ""}`}
                  href={qs ? `/videos?${qs}` : "/videos"}
                >
                  {option === "latest" ? "Latest" : option === "popular" ? "Most read" : "Oldest"}
                </Link>
              );
            })}
          </nav>
        )}
      </div>

      {articles.length === 0 ? (
        <div className="empty-state">
          <p>
            {category
              ? "No videos have been published in this category yet."
              : "No videos have been published yet."}
          </p>
        </div>
      ) : (
        <>
          <div className="news-grid news-grid--listing">
            {articles.map((article) => (
              <div key={article.id} className="news-card video-card">
                <Link href={`/${article.slug}`}>
                  {article.imageUrl || article.coverImage?.url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={article.imageUrl || article.coverImage!.url}
                      alt={article.imageAlt || article.title}
                      className="h-40 w-full object-cover rounded-lg"
                      loading="lazy"
                    />
                  ) : (
                    <div className="h-40 w-full rounded-lg bg-muted flex items-center justify-center">
                      <span className="text-muted-foreground">{article.category.name}</span>
                    </div>
                  )}
                  {article.videoDuration && (
                    <time className="video-duration" dateTime={`PT${article.videoDuration}S`}>
                      {Math.floor(article.videoDuration / 60)}:{String(article.videoDuration % 60).padStart(2, "0")}
                    </time>
                  )}
                  <span className="video-badge">Video</span>
                  <h3 className="video-title">{article.title}</h3>
                  <span className="video-category">{article.category.name}</span>
                  <time className="video-time" dateTime={article.publishedAt ?? undefined}>
                    {article.publishedAt ? new Date(article.publishedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : ""}
                  </time>
                </Link>
              </div>
            ))}
          </div>

          <Pagination
            page={page}
            totalPages={totalPages}
            pathname="/videos"
            query={extraQuery}
          />
        </>
      )}
    </div>
  );
}

function VideosLoading() {
  return (
    <div className="page-loading" role="status">
      <div className="skeleton skeleton--title" />
      <div className="skeleton skeleton--hero" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export default function VideosPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="site-main">
      <div className="container">
        <Suspense fallback={<VideosLoading />}>
          <VideosContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
