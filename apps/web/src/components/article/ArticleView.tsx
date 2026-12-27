import Image from "next/image";
import Link from "next/link";
import { ArticleDetail, Comment as ArticleComment, formatDate, readingTime, siteUrl } from "@/lib/api";
import {
  SITE_NAME,
  POLICY_PATHS,
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  safeJsonLd,
} from "@/lib/seo";
import ShareButtons from "@/components/article/ShareButtons";
import CommentSection from "@/components/article/CommentSection";
import NewsCard from "@/components/article/NewsCard";
import VideoPlayer from "@/components/article/VideoPlayer";

interface ArticleViewProps {
  article: ArticleDetail;
  comments: ArticleComment[];
}

export default function ArticleView({ article, comments }: ArticleViewProps) {
  const url = `${siteUrl()}/${article.canonicalSlug || article.slug}`;
  const author = article.author;

  const articleJsonLd = buildArticleJsonLd({
    id: article.id,
    title: article.title,
    slug: article.slug,
    canonicalSlug: article.canonicalSlug,
    excerpt: article.excerpt,
    content: article.content,
    seoTitle: article.seoTitle,
    seoDescription: article.seoDescription,
    canonicalUrl: article.canonicalUrl,
    publishedAt: article.publishedAt,
    createdAt: article.createdAt,
    updatedAt: article.updatedAt,
    contentType: article.contentType,
    videoUrl: article.videoUrl,
    videoProvider: article.videoProvider,
    videoDuration: article.videoDuration,
    author: {
      name: article.author.name,
      username: article.author.username,
      avatarUrl: article.author.avatarUrl,
    },
    category: {
      name: article.category.name,
      slug: article.category.slug,
    },
    tags: article.tags.map((tag) => ({ name: tag.name, slug: tag.slug })),
    imageUrl: article.imageUrl,
    imageAlt: article.imageAlt,
    coverImage: article.coverImage,
  });
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: "/" },
    { name: article.category.name, url: `/${article.category.slug}` },
    { name: article.title, url },
  ]);

  return (
    <article className="article-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(articleJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }} />

      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/${article.category.slug}`}>{article.category.name}</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{article.title}</span>
      </nav>

      <header className="article-header">
        <div className="article-header__meta">
          <Link className="meta meta--pill" href={`/${article.category.slug}`}>
            {article.category.name}
          </Link>
          {article.isBreaking && <span className="badge badge--breaking">Breaking</span>}
        </div>
        <h1 className="article-header__title">{article.title}</h1>
        {article.excerpt && <p className="article-header__excerpt">{article.excerpt}</p>}

        <div className="article-byline">
          {author.avatarUrl ? (
            <Image
              className="article-byline__avatar"
              src={author.avatarUrl}
              alt=""
              width={44}
              height={44}
              unoptimized
            />
          ) : (
            <span className="article-byline__avatar" aria-hidden="true">
              {author.name.charAt(0)}
            </span>
          )}
          <div className="article-byline__text">
            <Link className="article-byline__author" href={`/author/${author.username}`}>
              {author.name}
            </Link>
            <span className="article-byline__details">
              <time dateTime={article.publishedAt ?? undefined}>{formatDate(article.publishedAt)}</time>
              <span aria-hidden="true">·</span>
              <span>{readingTime(article.content)} min read</span>
              <span aria-hidden="true">·</span>
              <span>{article.viewCount.toLocaleString()} views</span>
            </span>
          </div>
        </div>
      </header>

      {(article.coverImage || article.imageUrl) && (
        <figure className="article-cover">
          <Image
            src={article.coverImage?.url || article.imageUrl || "/file.svg"}
            alt={article.coverImage?.alt || article.coverImage?.altText || article.imageAlt || article.title}
            width={1200}
            height={750}
            priority
            sizes="(max-width: 1000px) 100vw, 900px"
          />
          {article.coverImage?.altText && <figcaption>{article.coverImage.altText}</figcaption>}
        </figure>
      )}

      {article.contentType === "VIDEO" && article.videoUrl ? (
        <>
          <section className="article-video">
            <VideoPlayer
              videoUrl={article.videoUrl}
              videoProvider={article.videoProvider}
              videoDuration={article.videoDuration}
            />
          </section>
          {article.videoTranscript && (
            <section className="article-transcript" aria-labelledby="transcript-heading">
              <details className="article-transcript__details">
                <summary className="article-transcript__summary" id="transcript-heading">
                  Transcript
                </summary>
                <div
                  className="article-transcript__body prose"
                  dangerouslySetInnerHTML={{ __html: article.videoTranscript }}
                />
              </details>
            </section>
          )}
        </>
      ) : (
        <div className="article-body prose" dangerouslySetInnerHTML={{ __html: article.content }} />
      )}

      <ShareButtons title={article.title} url={url} />

      <aside className="article-trust" aria-label="Editorial standards and updates">
        <p>
          <strong>{SITE_NAME} editorial standards:</strong> This story was reported and edited under
          our <Link href={POLICY_PATHS.editorial}>editorial policy</Link> and{" "}
          <Link href={POLICY_PATHS.factChecking}>fact-checking standards</Link>. Last updated{" "}
          <time dateTime={article.updatedAt}>{formatDate(article.updatedAt)}</time>. Spotted an
          error? Read our <Link href={POLICY_PATHS.corrections}>corrections policy</Link> or{" "}
          <Link href="/contact">contact the newsroom</Link>.
        </p>
      </aside>

      {article.tags.length > 0 && (
        <footer className="article-tags">
          <span className="article-tags__label">Tags:</span>
          {article.tags.map((tag) => (
            <Link key={tag.id} className="tag-pill" href={`/tag/${tag.slug}`}>
              {tag.name}
            </Link>
          ))}
        </footer>
      )}

      {(article.prevArticle || article.nextArticle) && (
        <nav className="article-nav" aria-label="More articles">
          {article.prevArticle ? (
            <Link className="article-nav__link" href={`/${article.prevArticle.slug}`}>
              <span className="article-nav__label">← Previous</span>
              <span className="article-nav__title">{article.prevArticle.title}</span>
            </Link>
          ) : (
            <span />
          )}
          {article.nextArticle ? (
            <Link className="article-nav__link article-nav__link--next" href={`/${article.nextArticle.slug}`}>
              <span className="article-nav__label">Next →</span>
              <span className="article-nav__title">{article.nextArticle.title}</span>
            </Link>
          ) : null}
        </nav>
      )}

      {article.related && article.related.length > 0 && (
        <section className="home-section" aria-labelledby="related-title">
          <div className="section-head">
            <h2 id="related-title" className="section-head__title">
              Related Articles
            </h2>
          </div>
          <div className="news-grid">
            {article.related.map((related) => (
              <NewsCard key={related.id} article={related} />
            ))}
          </div>
        </section>
      )}

      <CommentSection articleId={article.id} initialComments={comments} />
    </article>
  );
}
