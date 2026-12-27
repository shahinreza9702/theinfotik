import type { Metadata } from "next";
import { Suspense } from "react";
import HomeContent from "@/components/home/HomeContent";
import {
  DEFAULT_ROBOTS,
  SITE_DESCRIPTION,
  SITE_KEYWORDS,
  SITE_TITLE_DEFAULT,
  buildAlternates,
  buildSocialMetadata,
} from "@/lib/seo";

export const metadata: Metadata = {
  title: { absolute: SITE_TITLE_DEFAULT },
  description: SITE_DESCRIPTION,
  keywords: SITE_KEYWORDS,
  alternates: buildAlternates("/"),
  robots: DEFAULT_ROBOTS,
  ...buildSocialMetadata({
    title: SITE_TITLE_DEFAULT,
    description: SITE_DESCRIPTION,
    url: "/",
    type: "website",
  }),
};

function HomeLoading() {
  return (
    <div className="page-loading" role="status" aria-live="polite">
      <div className="skeleton skeleton--hero" />
      <div className="skeleton-grid">
        <div className="skeleton" />
        <div className="skeleton" />
        <div className="skeleton" />
      </div>
      <span className="sr-only">Loading latest stories.</span>
    </div>
  );
}

export default function HomePage() {
  return (
    <main className="site-main">
      <div className="container">
        <Suspense fallback={<HomeLoading />}>
          <HomeContent />
        </Suspense>
      </div>
    </main>
  );
}
