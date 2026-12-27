"use client";

import Link from "next/link";
import Image from "next/image";
import * as React from "react";
import { getArticles, type ArticleListItem, timeAgo } from "@/lib/api";

interface LatestVideosProps {
  limit?: number;
}

export default function LatestVideos({ limit = 6 }: LatestVideosProps) {
  const [articles, setArticles] = React.useState<ArticleListItem[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    getArticles({ contentType: "VIDEO", limit, sort: "latest" })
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
  }, [limit]);

  if (loading) return null;
  if (articles.length === 0) return null;

  return (
    <section className="latest-videos" aria-label="Latest videos">
      <div className="latest-videos__inner">
        <div className="latest-videos__header">
          <h2 className="latest-videos__title">
            <span className="latest-videos__kicker">Video</span>
            Latest Videos
          </h2>
          <Link href="/videos" className="latest-videos__view-all">
            View all videos <span className="latest-videos__view-all__arrow">→</span>
          </Link>
        </div>

        <div className="latest-videos__grid">
          {articles.map((article) => (
            <article key={article.id} className="latest-videos__item">
              <Link className="latest-videos__item__link" href={`/${article.slug}`}>
                <div className="latest-videos__item__media">
                  {article.imageUrl || article.coverImage?.url ? (
                    <Image
                      src={article.imageUrl || article.coverImage!.url}
                      alt={article.imageAlt || article.title}
                      width={320}
                      height={180}
                    />
                  ) : (
                    <span className="latest-videos__item__thumb media-fallback" role="img" aria-label={article.title}>
                      <span className="media-fallback__label" aria-hidden="true">{article.category.name}</span>
                    </span>
                  )}
                  <span className="latest-videos__item__play" aria-hidden="true">▶</span>
                  {article.videoDuration && (
                    <time className="latest-videos__item__duration" dateTime={`PT${article.videoDuration}S`}>
                      {Math.floor(article.videoDuration / 60)}:{String(article.videoDuration % 60).padStart(2, "0")}
                    </time>
                  )}
                </div>
                <div className="latest-videos__item__body">
                  <span className="latest-videos__item__category">{article.category.name}</span>
                  <h3 className="latest-videos__item__title">{article.title}</h3>
                  <time className="latest-videos__item__time" dateTime={article.publishedAt ?? undefined}>
                    {timeAgo(article.publishedAt ?? article.createdAt)}
                  </time>
                </div>
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
