import Link from "next/link";
import { getHomeData } from "@/lib/api";
import HeroSection from "@/components/home/HeroSection";
import FeaturedStories from "@/components/home/FeaturedStories";
import HomeSpotlight from "@/components/home/HomeSpotlight";
import CategorySection from "@/components/home/CategorySection";
import LatestVideos from "@/components/home/LatestVideos";
import NewsletterForm from "@/components/home/NewsletterForm";
import AdvertisementSlot from "@/components/ads/AdvertisementSlot";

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

  const { breaking, hero, latest, featured, magazine, trending, videos, sections, settings, advertisements } =
    data;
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

      <AdvertisementSlot
        placement="HOME_TOP"
        ads={advertisements.HOME_TOP}
        className="ad-slot--home ad-slot--after-hero"
      />

      <FeaturedStories articles={featured} />

      {hasSpotlightContent && (
        <HomeSpotlight latest={latest} magazine={magazine} trending={trending} />
      )}

      <AdvertisementSlot
        placement="HOME_MIDDLE"
        ads={advertisements.HOME_MIDDLE}
        className="ad-slot--home ad-slot--mid"
      />

      {hasSections && (
        <div className="category-sections">
          {sections.map((section) => (
            <CategorySection key={section.id} section={section} />
          ))}
        </div>
      )}

      <LatestVideos articles={videos} />

      <AdvertisementSlot
        placement="HOME_BOTTOM"
        ads={advertisements.HOME_BOTTOM}
        className="ad-slot--home ad-slot--footer"
      />

      <NewsletterForm
        title={settings.newsletter_title || undefined}
        description={settings.newsletter_description || undefined}
      />
    </>
  );
}
