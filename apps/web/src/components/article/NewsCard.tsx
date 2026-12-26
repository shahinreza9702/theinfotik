import Image from "next/image";
import Link from "next/link";
import { ArticleListItem, formatDate, readingTime } from "@/lib/api";

interface NewsCardProps {
  article: ArticleListItem;
  priority?: boolean;
  showExcerpt?: boolean;
}

export default function NewsCard({ article, priority = false, showExcerpt = true }: NewsCardProps) {
  return (
    <article className="news-card">
      <Link className="news-card__media" href={`/${article.slug}`} tabIndex={-1} aria-hidden="true">
        <Image
          src={article.imageUrl || article.coverImage?.url || "/file.svg"}
          alt={article.imageAlt || article.title}
          width={640}
          height={400}
          priority={priority}
          sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw"
        />
      </Link>
      <div className="news-card__body">
        <Link className="meta" href={`/${article.category.slug}`}>
          {article.category.name}
        </Link>
        <h3 className="news-card__title">
          <Link href={`/${article.slug}`}>{article.title}</Link>
        </h3>
        {showExcerpt && article.excerpt && <p className="news-card__excerpt">{article.excerpt}</p>}
        <div className="news-card__meta">
          <span>{article.author.name}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={article.publishedAt ?? undefined}>{formatDate(article.publishedAt)}</time>
          <span aria-hidden="true">·</span>
          <span>{readingTime(article.excerpt ?? undefined)} min read</span>
        </div>
        {article.tags.length > 0 && (
          <div className="news-card__tags">
            {article.tags.slice(0, 3).map((tag) => (
              <Link key={tag.id} className="tag-pill" href={`/tag/${tag.slug}`}>
                #{tag.name}
              </Link>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
