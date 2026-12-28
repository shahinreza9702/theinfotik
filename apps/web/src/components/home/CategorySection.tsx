"use client";

import Link from "next/link";
import Image from "next/image";
import * as React from "react";
import {
  getArticles,
  readingTime,
  timeAgo,
  type ArticleListItem,
} from "@/lib/api";

interface CategorySectionProps {
  section: {
    id: string;
    title: string;
    category: { id: string; name: string; slug: string };
    articleLimit: number;
    layoutStyle: "grid" | "list" | "lead";
    contentType: "ARTICLE" | "VIDEO" | null;
  };
}

function Media({
  article,
  width,
  height,
  sizes,
}: {
  article: ArticleListItem;
  width: number;
  height: number;
  sizes: string;
}) {
  const imageSrc = article.imageUrl || article.coverImage?.url;

  if (imageSrc) {
    return (
      <Image
        src={imageSrc}
        alt={article.imageAlt || article.title}
        width={width}
        height={height}
        sizes={sizes}
      />
    );
  }

  return (
    <span className="media-fallback" role="img" aria-label={article.title}>
      <Image src="/file.svg" alt="" aria-hidden="true" width={28} height={28} />
      <span className="media-fallback__label" aria-hidden="true">
        {article.category.name}
      </span>
    </span>
  );
}

export default function CategorySection({ section }: CategorySectionProps) {
  const [articles, setArticles] = React.useState<ArticleListItem[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    getArticles({
      category: section.category.slug,
      contentType: section.contentType ?? undefined,
      limit: section.articleLimit,
      sort: "latest",
    })
      .then(({ articles }) => {
        if (active) {
          setArticles(articles);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [section.category.slug, section.contentType, section.articleLimit]);

  if (loading) return null;
  if (articles.length === 0) return null;

  const isLead = section.layoutStyle === "lead";
  const leadArticle = articles[0];

  return (
    <section
      className={`category-section category-section--${section.layoutStyle}`}
      aria-labelledby={`section-${section.id}`}
    >
      <div className="category-section__inner">
        <div className="category-section__header">
          <h2 id={`section-${section.id}`} className="category-section__title">
            <Link href={`/${section.category.slug}`}>{section.title}</Link>
          </h2>
          <Link href={`/${section.category.slug}`} className="category-section__view-all">
            View all
            <span className="category-section__view-all__arrow" aria-hidden="true">
              &rarr;
            </span>
          </Link>
        </div>

        {isLead && (
          <div className="category-section__lead">
            <article className="category-card category-card--lead">
              <div className="category-card__media">
                <Link
                  className="category-card__media-link"
                  href={`/${leadArticle.slug}`}
                  tabIndex={-1}
                  aria-hidden="true"
                >
                  <Media
                    article={leadArticle}
                    width={720}
                    height={405}
                    sizes="(max-width: 900px) 100vw, 55vw"
                  />
                </Link>
                <Link
                  className="category-card__badge"
                  href={`/${leadArticle.category.slug}`}
                >
                  {leadArticle.category.name}
                </Link>
              </div>
              <div className="category-card__body">
                <h3 className="category-card__title">
                  <Link href={`/${leadArticle.slug}`}>{leadArticle.title}</Link>
                </h3>
                {leadArticle.excerpt && (
                  <p className="category-card__excerpt">{leadArticle.excerpt}</p>
                )}
                <div className="category-card__meta">
                  <time dateTime={leadArticle.publishedAt ?? undefined}>
                    {timeAgo(leadArticle.publishedAt ?? leadArticle.createdAt)}
                  </time>
                  <span>{readingTime(leadArticle.excerpt ?? undefined)} min read</span>
                </div>
              </div>
            </article>

            <div className="category-section__lead-list">
              {articles.slice(1, 5).map((article) => (
                <article key={article.id} className="category-lead-row">
                  <Link className="category-lead-row__link" href={`/${article.slug}`}>
                    <span className="category-lead-row__media">
                      <Media
                        article={article}
                        width={240}
                        height={160}
                        sizes="120px"
                      />
                    </span>
                    <span className="category-lead-row__body">
                      <span className="category-lead-row__category">
                        {article.category.name}
                      </span>
                      <span className="category-lead-row__title">{article.title}</span>
                    </span>
                  </Link>
                </article>
              ))}
            </div>
          </div>
        )}

        {!isLead && section.layoutStyle === "list" && (
          <div className="category-section__list">
            {articles.map((article, index) => (
              <article key={article.id} className="category-list__item">
                <Link className="category-list__link" href={`/${article.slug}`}>
                  <span className="category-list__rank" aria-hidden="true">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="category-list__media">
                    <Media
                      article={article}
                      width={360}
                      height={240}
                      sizes="(max-width: 600px) 104px, 160px"
                    />
                  </span>
                  <div className="category-list__body">
                    <span className="category-list__eyebrow">
                      {article.category.name}
                    </span>
                    <h3 className="category-list__title">{article.title}</h3>
                    {article.excerpt && (
                      <p className="category-list__excerpt">{article.excerpt}</p>
                    )}
                    <div className="category-list__meta">
                      <time dateTime={article.publishedAt ?? undefined}>
                        {timeAgo(article.publishedAt ?? article.createdAt)}
                      </time>
                      <span>{readingTime(article.excerpt ?? undefined)} min read</span>
                    </div>
                  </div>
                </Link>
              </article>
            ))}
          </div>
        )}

        {!isLead && section.layoutStyle === "grid" && (
          <div className="category-section__grid">
            {articles.map((article) => (
              <article key={article.id} className="category-card">
                <div className="category-card__media">
                  <Link
                    className="category-card__media-link"
                    href={`/${article.slug}`}
                    tabIndex={-1}
                    aria-hidden="true"
                  >
                    <Media
                      article={article}
                      width={480}
                      height={300}
                      sizes="(max-width: 600px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    />
                  </Link>
                  <Link
                    className="category-card__badge"
                    href={`/${article.category.slug}`}
                  >
                    {article.category.name}
                  </Link>
                </div>
                <div className="category-card__body">
                  <h3 className="category-card__title">
                    <Link href={`/${article.slug}`}>{article.title}</Link>
                  </h3>
                  {article.excerpt && (
                    <p className="category-card__excerpt">{article.excerpt}</p>
                  )}
                  <div className="category-card__meta">
                    <time dateTime={article.publishedAt ?? undefined}>
                      {timeAgo(article.publishedAt ?? article.createdAt)}
                    </time>
                    <span>{readingTime(article.excerpt ?? undefined)} min read</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
