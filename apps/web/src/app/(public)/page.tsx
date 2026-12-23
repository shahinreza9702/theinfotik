import { Suspense } from "react";
import HomeContent from "@/components/home/HomeContent";

function HomeLoading() {
  return (
    <div className="page-loading" role="status" aria-live="polite">
      <div className="skeleton skeleton--hero" />
      <div className="skeleton-grid">
        <div className="skeleton" />
        <div className="skeleton" />
        <div className="skeleton" />
      </div>
      <span className="sr-only">Loading latest stories…</span>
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
