import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArticleListItem, readingTime, timeAgo } from "@/lib/api";

interface HeroSectionProps {
  articles?: ArticleListItem[];
}

const HeroSection = ({ articles = [] }: HeroSectionProps) => {
  const [mainNews, secondNews, thirdNews, fourthNews] = articles;

  if (!mainNews) {
    return (
      <section className="hero">
        <div className="empty-state">
          <h1>Welcome to TheInfotik</h1>
          <p>No published stories yet. Check back soon for the latest news.</p>
        </div>
      </section>
    );
  }

  const sideNews = [secondNews, thirdNews, fourthNews].filter(
    (item): item is ArticleListItem => Boolean(item)
  );

  return (
    <section className="hero" aria-label="Top stories">
      <div className="hero__grid">
        <article className="media-card media-card--lead">
          <Link className="media-card__link" href={`/${mainNews.slug}`}>
            <Image
              src={mainNews.imageUrl || mainNews.coverImage?.url || "/file.svg"}
              alt={mainNews.imageAlt || mainNews.title}
              width={864}
              height={576}
              priority
              sizes="(max-width: 900px) 100vw, 60vw"
            />
            <div className="media-card__body">
              <span className="meta">{mainNews.category.name}</span>
              <h1 className="media-card__title">{mainNews.title}</h1>
              <p className="media-card__summary u-clamp-2">{mainNews.excerpt}</p>
              <span className="article-meta">
                <time className="article-meta__item" dateTime={mainNews.publishedAt ?? undefined}>
                  {timeAgo(mainNews.publishedAt)}
                </time>
                <span className="article-meta__item">{readingTime(mainNews.excerpt ?? undefined)} min read</span>
                <span className="article-meta__item article-meta__item--by">By {mainNews.author.name}</span>
              </span>
            </div>
          </Link>
          <Link className="btn btn--primary media-cta" href={`/${mainNews.slug}`}>
            <span>Read Full Story</span>
            <span className="media-cta__arrow" aria-hidden="true">
              &rarr;
            </span>
          </Link>
        </article>

        {sideNews.length > 0 && (
          <div className="hero__side">
            {sideNews[0] && (
              <article className="media-card">
                <Link className="media-card__link" href={`/${sideNews[0].slug}`}>
                  <Image
                    src={sideNews[0].imageUrl || sideNews[0].coverImage?.url || "/file.svg"}
                    alt={sideNews[0].imageAlt || sideNews[0].title}
                    width={522}
                    height={348}
                    sizes="(max-width: 900px) 100vw, 40vw"
                  />
                  <div className="media-card__body">
                    <span className="meta">{sideNews[0].category.name}</span>
                    <h2 className="media-card__title">{sideNews[0].title}</h2>
                    <span className="article-meta">
                      <time className="article-meta__item" dateTime={sideNews[0].publishedAt ?? undefined}>
                        {timeAgo(sideNews[0].publishedAt)}
                      </time>
                      <span className="article-meta__item">
                        {readingTime(sideNews[0].excerpt ?? undefined)} min read
                      </span>
                    </span>
                  </div>
                </Link>
              </article>
            )}
            {sideNews.length > 1 && (
              <div className="hero__row">
                {sideNews.slice(1).map((item) => (
                  <article className="media-card" key={item.id}>
                    <Link className="media-card__link" href={`/${item.slug}`}>
                      <Image
                        src={item.imageUrl || item.coverImage?.url || "/file.svg"}
                        alt={item.imageAlt || item.title}
                        width={300}
                        height={200}
                        sizes="(max-width: 900px) 100vw, 20vw"
                      />
                      <div className="media-card__body">
                        <span className="meta">{item.category.name}</span>
                        <h2 className="media-card__title">{item.title}</h2>
                        <span className="article-meta">
                          <time className="article-meta__item" dateTime={item.publishedAt ?? undefined}>
                            {timeAgo(item.publishedAt)}
                          </time>
                          <span className="article-meta__item">
                            {readingTime(item.excerpt ?? undefined)} min read
                          </span>
                        </span>
                      </div>
                    </Link>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

export default HeroSection;
