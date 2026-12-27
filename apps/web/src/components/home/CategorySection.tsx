"use client";

import Link from "next/link";
import Image from "next/image";
import * as React from "react";
import { getArticles, type ArticleListItem } from "@/lib/api";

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

  return (
    <section className="category-section" aria-labelledby={`section-${section.id}`}>
      <div className="category-section__inner">
        <div className="category-section__header">
          <h2 className="category-section__title">
            <Link href={`/${section.category.slug}`}>{section.title}</Link>
          </h2>
          <Link href={`/${section.category.slug}`} className="category-section__view-all">
            View all <span className="category-section__view-all__arrow">→</span>
          </Link>
        </div>

        {isLead && articles.length > 0 && (
          <div className="category-section__lead">
            <article className="category-section__lead__item">
              <Link className="category-section__lead__link" href={`/${articles[0].slug}`}>
                {articles[0].imageUrl || articles[0].coverImage?.url ? (
                  <Image
                    src={articles[0].imageUrl || articles[0].coverImage!.url}
                    alt={articles[0].imageAlt || articles[0].title}
                    width={520}
                    height={346}
                    sizes="(max-width: 768px) 100vw, 40vw"
                  />
                ) : (
                  <span className="category-section__lead__thumb media-fallback" role="img" aria-label={articles[0].title}>
                    <span className="media-fallback__label" aria-hidden="true">{articles[0].category.name}</span>
                  </span>
                )}
                <span className="category-section__lead__badge">{articles[0].category.name}</span>
                <h3 className="category-section__lead__title">{articles[0].title}</h3>
                <time className="category-section__lead__time" dateTime={articles[0].publishedAt ?? undefined}>
                  {articles[0].publishedAt ? new Date(articles[0].publishedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : ""}
                </time>
              </Link>
            </article>
            <div className="category-section__supporting">
              {articles.slice(1, 5).map((article) => (
                <article key={article.id} className="category-section__supporting__item">
                  <Link className="category-section__supporting__link" href={`/${article.slug}`}>
                    <div className="category-section__supporting__thumb">
                      {article.imageUrl || article.coverImage?.url ? (
                        <Image
                          src={article.imageUrl || article.coverImage!.url}
                          alt={article.imageAlt || article.title}
                          width={160}
                          height={106}
                        />
                      ) : (
                        <span className="category-section__supporting__thumb media-fallback" role="img" aria-label={article.title}>
                          <span className="media-fallback__label" aria-hidden="true">{article.category.name}</span>
                        </span>
                      )}
                    </div>
                    <div className="category-section__supporting__body">
                      <span className="category-section__supporting__category">{article.category.name}</span>
                      <h4 className="category-section__supporting__title">{article.title}</h4>
                    </div>
                  </Link>
                </article>
              ))}
            </div>
          </div>
        )}

        {!isLead && section.layoutStyle === "list" && (
          <div className="category-section__list">
            {articles.map((article) => (
              <article key={article.id} className="category-section__list__item">
                <Link className="category-section__list__link" href={`/${article.slug}`}>
                  {article.imageUrl || article.coverImage?.url ? (
                    <Image
                      src={article.imageUrl || article.coverImage!.url}
                      alt={article.imageAlt || article.title}
                      width={120}
                      height={80}
                    />
                  ) : (
                    <span className="category-section__list__thumb media-fallback" role="img" aria-label={article.title}>
                      <span className="media-fallback__label" aria-hidden="true">{article.category.name}</span>
                    </span>
                  )}
                  <div className="category-section__list__body">
                    <span className="category-section__list__category">{article.category.name}</span>
                    <h4 className="category-section__list__title">{article.title}</h4>
                  </div>
                </Link>
              </article>
            ))}
          </div>
        )}

        {!isLead && section.layoutStyle === "grid" && (
          <div className="category-section__grid">
            {articles.map((article) => (
              <article key={article.id} className="category-section__grid__item">
                <Link className="category-section__grid__link" href={`/${article.slug}`}>
                  {article.imageUrl || article.coverImage?.url ? (
                    <Image
                      src={article.imageUrl || article.coverImage!.url}
                      alt={article.imageAlt || article.title}
                      width={240}
                      height={160}
                    />
                  ) : (
                    <span className="category-section__grid__thumb media-fallback" role="img" aria-label={article.title}>
                      <span className="media-fallback__label" aria-hidden="true">{article.category.name}</span>
                    </span>
                  )}
                  <div className="category-section__grid__body">
                    <span className="category-section__grid__category">{article.category.name}</span>
                    <h4 className="category-section__grid__title">{article.title}</h4>
                  </div>
                </Link>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
