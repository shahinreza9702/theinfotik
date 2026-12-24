import Image from "next/image";
import Link from "next/link";
import { ArticleListItem } from "@/lib/api";
import NewsCard from "@/components/article/NewsCard";
import Pagination from "@/components/article/Pagination";

interface ListingViewProps {
  title: string;
  description?: string | null;
  eyebrow?: string;
  imageUrl?: string | null;
  basePath: string;
  articles: ArticleListItem[];
  page: number;
  totalPages: number;
  sort?: string;
  extraQuery?: Record<string, string | undefined>;
  featured?: boolean;
  emptyMessage?: string;
}

const SORT_OPTIONS = [
  { value: "latest", label: "Latest" },
  { value: "popular", label: "Most read" },
  { value: "oldest", label: "Oldest" },
];

export default function ListingView({
  title,
  description,
  eyebrow,
  imageUrl,
  basePath,
  articles,
  page,
  totalPages,
  sort = "latest",
  extraQuery = {},
  featured = false,
  emptyMessage = "No articles have been published here yet.",
}: ListingViewProps) {
  const [featuredArticle, ...rest] = articles;
  const gridArticles = featured && featuredArticle ? rest : articles;

  return (
    <div className="listing-page">
      <header className="listing-header">
        {imageUrl && (
          <Image
            className="listing-header__image"
            src={imageUrl}
            alt=""
            width={120}
            height={120}
            unoptimized
          />
        )}
        <div>
          {eyebrow && <span className="listing-header__eyebrow">{eyebrow}</span>}
          <h1 className="listing-header__title">{title}</h1>
          {description && <p className="listing-header__description">{description}</p>}
        </div>
      </header>

      <div className="listing-toolbar">
        <span className="listing-toolbar__count">
          {articles.length + (page - 1) * 12 > 0 && totalPages > 1
            ? `Page ${page} of ${totalPages}`
            : `${articles.length} article${articles.length === 1 ? "" : "s"}`}
        </span>
        {articles.length > 0 && (
          <nav className="sort-links" aria-label="Sort articles">
            <span>Sort:</span>
            {SORT_OPTIONS.map((option) => {
              const params = new URLSearchParams();
              for (const [key, value] of Object.entries(extraQuery)) {
                if (value) params.set(key, value);
              }
              if (option.value !== "latest") params.set("sort", option.value);
              const qs = params.toString();
              return (
                <Link
                  key={option.value}
                  className={`sort-links__link ${sort === option.value ? "is-active" : ""}`}
                  href={qs ? `${basePath}?${qs}` : basePath}
                >
                  {option.label}
                </Link>
              );
            })}
          </nav>
        )}
      </div>

      {articles.length === 0 ? (
        <div className="empty-state">
          <p>{emptyMessage}</p>
        </div>
      ) : (
        <>
          {featured && featuredArticle && page === 1 && (
            <section className="featured-article" aria-label="Featured article">
              <Link className="featured-article__media" href={`/${featuredArticle.slug}`}>
                <Image
                  src={featuredArticle.imageUrl || featuredArticle.coverImage?.url || "/file.svg"}
                  alt={featuredArticle.imageAlt || featuredArticle.title}
                  width={960}
                  height={540}
                  priority
                  sizes="(max-width: 900px) 100vw, 900px"
                />
              </Link>
              <div className="featured-article__body">
                <span className="meta">{featuredArticle.category.name}</span>
                <h2 className="featured-article__title">
                  <Link href={`/${featuredArticle.slug}`}>{featuredArticle.title}</Link>
                </h2>
                {featuredArticle.excerpt && <p>{featuredArticle.excerpt}</p>}
              </div>
            </section>
          )}

          {gridArticles.length > 0 && (
            <div className="news-grid news-grid--listing">
              {gridArticles.map((article) => (
                <NewsCard key={article.id} article={article} />
              ))}
            </div>
          )}

          <Pagination
            page={page}
            totalPages={totalPages}
            pathname={basePath}
            query={{ ...extraQuery, ...(sort && sort !== "latest" ? { sort } : {}) }}
          />
        </>
      )}
    </div>
  );
}
