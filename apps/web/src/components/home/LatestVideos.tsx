import Image from "next/image";
import Link from "next/link";
import { ArticleListItem, timeAgo } from "@/lib/api";
import { formatVideoDuration } from "@/lib/video";

interface LatestVideosProps {
  articles?: ArticleListItem[];
  limit?: number;
}

function VideoThumb({ article }: { article: ArticleListItem }) {
  const src = article.imageUrl || article.coverImage?.url;

  if (src) {
    return (
      <Image
        src={src}
        alt={article.imageAlt || article.title}
        width={480}
        height={270}
        sizes="(max-width: 600px) 100vw, (max-width: 1024px) 50vw, 33vw"
      />
    );
  }

  return (
    <span className="media-fallback video-tile__placeholder" role="img" aria-label={article.title}>
      <Image src="/file.svg" alt="" aria-hidden="true" width={36} height={36} />
      <span className="media-fallback__label" aria-hidden="true">
        {article.category.name}
      </span>
    </span>
  );
}

export default function LatestVideos({ articles = [], limit = 6 }: LatestVideosProps) {
  const videos = articles
    .filter((article) => article.contentType === "VIDEO")
    .slice(0, limit);

  if (videos.length === 0) return null;

  return (
    <section className="video-section" aria-labelledby="latest-videos-heading">
      <div className="video-section__inner">
        <div className="video-section__header">
          <h2 id="latest-videos-heading" className="video-section__title">
            <span className="video-section__mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
            Latest Videos
          </h2>
          <Link href="/videos" className="video-section__view-all">
            View all videos
            <span className="video-section__view-all__arrow" aria-hidden="true">
              &rarr;
            </span>
          </Link>
        </div>

        <div className="video-section__grid">
          {videos.map((article) => {
            const publishedAt = article.publishedAt ?? article.createdAt;

            return (
              <article key={article.id} className="video-tile">
                <div className="video-tile__media">
                  <Link
                    className="video-tile__media-link"
                    href={`/${article.slug}`}
                    tabIndex={-1}
                    aria-hidden="true"
                  >
                    <VideoThumb article={article} />
                  </Link>
                  <Link className="video-tile__badge" href={`/${article.category.slug}`}>
                    {article.category.name}
                  </Link>
                  <span className="video-tile__play" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </span>
                  {article.videoDuration ? (
                    <time
                      className="video-tile__duration"
                      dateTime={`PT${article.videoDuration}S`}
                    >
                      {formatVideoDuration(article.videoDuration)}
                    </time>
                  ) : null}
                </div>

                <div className="video-tile__body">
                  <h3 className="video-tile__title">
                    <Link href={`/${article.slug}`}>{article.title}</Link>
                  </h3>
                  {article.excerpt && <p className="video-tile__excerpt">{article.excerpt}</p>}
                  <div className="video-tile__meta">
                    <time dateTime={article.publishedAt ?? undefined}>
                      {timeAgo(publishedAt)}
                    </time>
                    <span>{article.viewCount.toLocaleString()} views</span>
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
