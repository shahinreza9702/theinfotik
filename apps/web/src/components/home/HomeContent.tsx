import Link from "next/link";
import { getHomeData } from "@/lib/api";
import HeroSection from "@/components/home/HeroSection";
import FeaturedStories from "@/components/home/FeaturedStories";
import HomeSpotlight from "@/components/home/HomeSpotlight";
import CategorySection from "@/components/home/CategorySection";
import LatestVideos from "@/components/home/LatestVideos";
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

  const { breaking, hero, latest, featured, magazine, trending, sections, settings } = data;
  const hasSpotlightContent =
    latest.length > 0 || magazine.length > 0 || trending.length > 0;
  const hasSections = sections.length > 0;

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

      <FeaturedStories articles={featured} />

      {hasSpotlightContent && (
        <HomeSpotlight latest={latest} magazine={magazine} trending={trending} />
      )}

      {hasSections && (
        <div className="category-sections">
          {sections.map((section) => (
            <CategorySection key={section.id} section={section} />
          ))}
        </div>
      )}

      <LatestVideos />

      <AdSlot />

      <NewsletterForm
        title={settings.newsletter_title || undefined}
        description={settings.newsletter_description || undefined}
      />
    </>
  );
}
