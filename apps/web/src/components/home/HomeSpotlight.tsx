import Image from "next/image";
import Link from "next/link";
import { ArticleListItem, readingTime, timeAgo } from "@/lib/api";
import MagazineCarousel from "@/components/home/MagazineCarousel";

interface HomeSpotlightProps {
  latest: ArticleListItem[];
  magazine: ArticleListItem[];
  trending: ArticleListItem[];
}

function StoryThumb({ article }: { article: ArticleListItem }) {
  const src = article.imageUrl || article.coverImage?.url;
  const alt = article.imageAlt || article.title;

  if (src) {
    return <Image className="u-thumb" src={src} alt={alt} width={96} height={72} sizes="96px" />;
  }

  return (
    <span className="u-thumb media-fallback" role="img" aria-label={alt}>
      <Image src="/file.svg" alt="" aria-hidden="true" width={28} height={28} />
      <span className="media-fallback__label" aria-hidden="true">
        {article.category.name}
      </span>
    </span>
  );
}

export default function HomeSpotlight({ latest, magazine, trending }: HomeSpotlightProps) {
  return (
    <section className="spotlight" aria-label="News highlights">
      <div className="spotlight__grid">
        <section className="panel" aria-labelledby="latest-news-heading">
          <div className="panel__head">
            <h2 id="latest-news-heading" className="panel__title">
              Latest News
            </h2>
            <Link className="panel__more" href="/latest">
              View All <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>

          {latest.length > 0 ? (
            <div className="story-list">
              {latest.map((article) => {
                const publishedAt = article.publishedAt ?? article.createdAt;
                return (
                  <article key={article.id} className="story">
                    <Link className="story__link" href={`/${article.slug}`}>
                      <StoryThumb article={article} />
                      <span className="story__body">
                        <span className="story__meta">
                          <span className="story__tag">{article.category.name}</span>
                          {article.isBreaking && <span className="badge--breaking">Breaking</span>}
                          {article.isFeatured && (
                            <span className="story__star" title="Featured story">
                              <span aria-hidden="true">&#9733;</span>
                              <span className="sr-only">Featured story</span>
                            </span>
                          )}
                          <span className="article-meta">
                            <time
                              className="article-meta__item"
                              dateTime={article.publishedAt ?? undefined}
                            >
                              {timeAgo(publishedAt)}
                            </time>
                            <span className="article-meta__item">
                              {readingTime(article.excerpt ?? undefined)} min read
                            </span>
                          </span>
                        </span>
                        <span className="story__title u-clamp-2">{article.title}</span>
                      </span>
                    </Link>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="panel__empty">No stories have been published yet. Check back soon.</p>
          )}
        </section>

        <section className="panel panel--feature" aria-labelledby="from-magazine-heading">
          <div className="panel__head">
            <h2 id="from-magazine-heading" className="panel__title">
              From the Magazine
            </h2>
            <span className="panel__note">Top 5 this month</span>
          </div>

          {magazine.length > 0 ? (
            <MagazineCarousel articles={magazine} />
          ) : (
            <p className="panel__empty">
              This month&apos;s most-read stories will appear here as they are published.
            </p>
          )}
        </section>

        <section className="panel" aria-labelledby="trending-now-heading">
          <div className="panel__head">
            <h2 id="trending-now-heading" className="panel__title">
              Trending Now
            </h2>
          </div>

          {trending.length > 0 ? (
            <ol className="trend-list">
              {trending.map((article, index) => {
                const publishedAt = article.publishedAt ?? article.createdAt;
                return (
                  <li key={article.id} className="trend">
                    <Link className="trend__link" href={`/${article.slug}`}>
                      <span className="trend__rank" aria-hidden="true">
                        {index + 1}
                      </span>
                      <StoryThumb article={article} />
                      <span className="trend__body">
                        <span className="trend__title u-clamp-2">{article.title}</span>
                        <span className="article-meta">
                          <time
                            className="article-meta__item"
                            dateTime={article.publishedAt ?? undefined}
                          >
                            {timeAgo(publishedAt)}
                          </time>
                          <span className="article-meta__item">
                            {readingTime(article.excerpt ?? undefined)} min read
                          </span>
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="panel__empty">
              Trending stories will appear as readers discover them.
            </p>
          )}
        </section>
      </div>
    </section>
  );
}
