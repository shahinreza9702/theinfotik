import Image from "next/image";
import Link from "next/link";
import { ArticleDetail, Comment as ArticleComment, formatDate, readingTime, siteUrl } from "@/lib/api";
import ShareButtons from "@/components/article/ShareButtons";
import CommentSection from "@/components/article/CommentSection";
import NewsCard from "@/components/article/NewsCard";

interface ArticleViewProps {
  article: ArticleDetail;
  comments: ArticleComment[];
}

function safeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export default function ArticleView({ article, comments }: ArticleViewProps) {
  const url = `${siteUrl()}/${article.canonicalSlug || article.slug}`;
  const imageUrl = article.imageUrl || `${siteUrl()}/opengraph-image`;
  const author = article.author;

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.seoTitle || article.title,
    description: article.seoDescription || article.excerpt || undefined,
    image: [imageUrl],
    datePublished: article.publishedAt || article.createdAt,
    dateModified: article.updatedAt,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    author: {
      "@type": "Person",
      name: author.name,
      url: `${siteUrl()}/author/${author.username}`,
    },
    publisher: {
      "@type": "Organization",
      name: "TheInfotik",
      logo: { "@type": "ImageObject", url: `${siteUrl()}/icon` },
    },
    articleSection: article.category.name,
    keywords: article.tags.map((tag) => tag.name).join(", "),
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteUrl() },
      {
        "@type": "ListItem",
        position: 2,
        name: article.category.name,
        item: `${siteUrl()}/${article.category.slug}`,
      },
      { "@type": "ListItem", position: 3, name: article.title, item: url },
    ],
  };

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

      <ShareButtons title={article.title} url={url} />

      <div
        className="article-body prose"
        dangerouslySetInnerHTML={{ __html: article.content }}
      />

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
