import Image from "next/image";
import Link from "next/link";
import { getHomeData, readingTime, timeAgo } from "@/lib/api";
import HeroSection from "@/components/home/HeroSection";
import NewsCard from "@/components/article/NewsCard";
import NewsletterForm from "@/components/home/NewsletterForm";

function AdSlot({ label = "Advertisement" }: { label?: string }) {
  return (
    <aside className="ad-slot" aria-label="Advertisement">
      <span className="ad-slot__label">{label}</span>
      <span className="ad-slot__placeholder">Ad space available</span>
    </aside>
  );
}

export default async function HomeContent() {
  let data;
  try {
    data = await getHomeData();
  } catch {
    return (
      <div className="empty-state">
        <h1>Unable to load the latest stories</h1>
        <p>The news service is temporarily unavailable. Please make sure the API server is running and try again.</p>
      </div>
    );
  }

  const { breaking, hero, latest, mostRead, trending, sections, settings } = data;
  const latestStories = latest.slice(0, 6);

  return (
    <>
      {breaking.length > 0 && (
        <div className="breaking-ticker" role="region" aria-label="Breaking news">
          <span className="breaking-ticker__label">Breaking</span>
          <ul className="breaking-ticker__list">
            {breaking.map((article) => (
              <li key={article.id}>
                <Link href={`/${article.slug}`}>{article.title}</Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <HeroSection articles={hero} />

      <AdSlot />

      <div className="home-layout">
        <div className="home-main">
          <section className="home-section" aria-labelledby="latest-title">
            <div className="section-head">
              <h2 id="latest-title" className="section-head__title">
                Latest News
              </h2>
              <Link className="section-head__link" href="/latest">
                View all →
              </Link>
            </div>
            <div className="news-grid">
              {latestStories.map((article, index) => (
                <NewsCard key={article.id} article={article} priority={index < 2} />
              ))}
            </div>
          </section>

          {sections.map(({ category, articles }) => (
            <section className="home-section" key={category.id} aria-labelledby={`section-${category.id}`}>
              <div className="section-head">
                <h2 id={`section-${category.id}`} className="section-head__title">
                  {category.name}
                </h2>
                <Link className="section-head__link" href={`/${category.slug}`}>
                  More in {category.name} →
                </Link>
              </div>
              <div className="news-grid">
                {articles.map((article) => (
                  <NewsCard key={article.id} article={article} />
                ))}
              </div>
            </section>
          ))}
        </div>

        <aside className="sidebar" aria-label="Sidebar">
          <section className="widget" aria-labelledby="most-read-title">
            <h2 id="most-read-title" className="widget__title">
              Most Read
            </h2>
            <ol className="ranked-list">
              {mostRead.map((article, index) => (
                <li key={article.id} className="ranked-list__item">
                  <span className="ranked-list__number">{index + 1}</span>
                  <div className="ranked-list__content">
                    <Link className="ranked-list__title" href={`/${article.slug}`}>
                      {article.title}
                    </Link>
                    <span className="ranked-list__meta">
                      {article.category.name} · {article.viewCount.toLocaleString()} views
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <AdSlot label="Sponsored" />

          <section className="widget" aria-labelledby="trending-title">
            <h2 id="trending-title" className="widget__title">
              Trending Now
            </h2>
            <ul className="trending-list">
              {trending.map((article) => (
                <li key={article.id} className="trending-list__item">
                  <Link className="trending-list__link" href={`/${article.slug}`}>
                    <Image
                      className="trending-list__image"
                      src={article.imageUrl || article.coverImage?.url || "/file.svg"}
                      alt={article.imageAlt || article.title}
                      width={96}
                      height={72}
                      sizes="96px"
                    />
                    <span className="trending-list__text">
                      <span className="trending-list__title">{article.title}</span>
                      <span className="trending-list__meta">
                        {timeAgo(article.publishedAt)} · {readingTime(article.excerpt ?? undefined)} min read
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>

      <NewsletterForm
        title={settings.newsletter_title || undefined}
        description={settings.newsletter_description || undefined}
      />
    </>
  );
}
