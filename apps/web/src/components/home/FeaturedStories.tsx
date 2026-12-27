import Link from "next/link";
import Image from "next/image";
import { ArticleListItem, readingTime, timeAgo } from "@/lib/api";

interface FeaturedStoriesProps {
  articles: ArticleListItem[];
}

export default function FeaturedStories({ articles = [] }: FeaturedStoriesProps) {
  if (articles.length === 0) return null;

  const [lead, ...supporting] = articles;

  return (
    <section className="featured-stories" aria-label="Featured stories">
      <div className="featured-stories__inner">
        <h2 className="featured-stories__heading">
          <span className="featured-stories__kicker">Featured</span>
          Featured Stories
        </h2>

        {lead && (
          <article className="featured__lead" aria-labelledby="featured-lead-heading">
            <div className="featured__lead__media">
              <Link className="featured__lead__link" href={`/${lead.slug}`}>
                {lead.imageUrl || lead.coverImage?.url ? (
                  <Image
                    src={lead.imageUrl || lead.coverImage!.url}
                    alt={lead.imageAlt || lead.title}
                    width={720}
                    height={480}
                    priority
                    sizes="(max-width: 768px) 100vw, 50vw"
                  />
                ) : (
                  <Image src="/file.svg" alt="" aria-hidden="true" width={720} height={480} />
                )}
              </Link>
              <span className="featured__lead__badge">{lead.category.name}</span>
            </div>
            <div className="featured__lead__body">
              <h2 id="featured-lead-heading" className="featured__lead__title">
                <Link href={`/${lead.slug}`}>{lead.title}</Link>
              </h2>
              {lead.excerpt && (
                <p className="featured__lead__excerpt">{lead.excerpt}</p>
              )}
              <div className="featured__lead__meta">
                <Link href={`/${lead.category.slug}`} className="featured__lead__category">
                  {lead.category.name}
                </Link>
                <time className="featured__lead__time" dateTime={lead.publishedAt ?? undefined}>
                  {timeAgo(lead.publishedAt ?? lead.createdAt)}
                </time>
                <span className="featured__lead__reading">
                  {readingTime(lead.excerpt ?? undefined)} min read
                </span>
              </div>
            </div>
          </article>
        )}

        {supporting.length > 0 && (
          <div className="featured__supporting">
            {supporting.slice(0, 3).map((article) => (
              <article key={article.id} className="featured__item">
                <Link className="featured__item__link" href={`/${article.slug}`}>
                  {article.imageUrl || article.coverImage?.url ? (
                    <Image
                      src={article.imageUrl || article.coverImage!.url}
                      alt={article.imageAlt || article.title}
                      width={320}
                      height={213}
                      sizes="(max-width: 768px) 100vw, 25vw"
                    />
                  ) : (
                    <span className="featured__item__thumb media-fallback" role="img" aria-label={article.title}>
                      <span className="media-fallback__label" aria-hidden="true">
                        {article.category.name}
                      </span>
                    </span>
                  )}
                  <div className="featured__item__body">
                    <span className="featured__item__category">{article.category.name}</span>
                    <h3 className="featured__item__title">{article.title}</h3>
                    <span className="featured__item__meta">
                      <time dateTime={article.publishedAt ?? undefined}>
                        {timeAgo(article.publishedAt ?? article.createdAt)}
                      </time>
                    </span>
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
