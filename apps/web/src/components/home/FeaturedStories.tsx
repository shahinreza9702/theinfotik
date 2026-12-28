import Link from "next/link";
import Image from "next/image";
import { ArticleListItem, readingTime, timeAgo } from "@/lib/api";

interface FeaturedStoriesProps {
  articles: ArticleListItem[];
}

const MAX_FEATURED_STORIES = 5;

export default function FeaturedStories({ articles = [] }: FeaturedStoriesProps) {
  const stories = articles.slice(0, MAX_FEATURED_STORIES);

  if (stories.length === 0) return null;

  return (
    <section className="featured-stories" aria-labelledby="featured-stories-heading">
      <div className="featured-stories__inner">
        <div className="featured-stories__head">
          <h2 id="featured-stories-heading" className="featured-stories__heading">
            <span className="featured-stories__kicker">Featured</span>
            Featured Stories
          </h2>
          <Link className="featured-stories__more" href="/featured">
            Show All
            <span className="featured-stories__more-arrow" aria-hidden="true">
              &rarr;
            </span>
          </Link>
        </div>

        <div className="featured-stories__grid">
          {stories.map((article) => {
            const imageSrc = article.imageUrl || article.coverImage?.url;
            const publishedAt = article.publishedAt ?? article.createdAt;

            return (
              <article key={article.id} className="featured-card">
                <div className="featured-card__media">
                  <Link
                    className="featured-card__media-link"
                    href={`/${article.slug}`}
                    tabIndex={-1}
                    aria-hidden="true"
                  >
                    {imageSrc ? (
                      <Image
                        src={imageSrc}
                        alt={article.imageAlt || article.title}
                        width={480}
                        height={300}
                        sizes="(max-width: 480px) 100vw, (max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
                      />
                    ) : (
                      <span className="featured-card__placeholder media-fallback">
                        <Image src="/file.svg" alt="" aria-hidden="true" width={40} height={40} />
                        <span className="media-fallback__label" aria-hidden="true">
                          {article.category.name}
                        </span>
                      </span>
                    )}
                  </Link>
                  <Link
                    className="featured-card__category"
                    href={`/${article.category.slug}`}
                  >
                    {article.category.name}
                  </Link>
                </div>

                <div className="featured-card__body">
                  <h3 className="featured-card__title">
                    <Link href={`/${article.slug}`}>{article.title}</Link>
                  </h3>
                  {article.excerpt && (
                    <p className="featured-card__excerpt">{article.excerpt}</p>
                  )}
                  <div className="featured-card__meta">
                    <time dateTime={article.publishedAt ?? undefined}>
                      {timeAgo(publishedAt)}
                    </time>
                    <span>{readingTime(article.excerpt ?? undefined)} min read</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
