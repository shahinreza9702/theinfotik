import type { Metadata } from "next";
import { Suspense } from "react";
import { getArticles } from "@/lib/api";
import {
  SITE_KEYWORDS,
  buildAlternates,
  buildSocialMetadata,
  normalizeKeywords,
  siteUrl,
  withSiteName,
} from "@/lib/seo";
import ListingView from "@/components/article/ListingView";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const sp = await searchParams;
  const q = first(sp.q)?.trim() || "";
  const title = q ? `Search: ${q}` : "Search";
  const description = q
    ? `Search results for "${q}" on The Infotik.`
    : "Search news, technology, business, politics, sports and more on The Infotik.";
  const canonical = `/search${q ? `?q=${encodeURIComponent(q)}` : ""}`;
  return {
    title,
    description,
    keywords: normalizeKeywords(q ? [q, ...SITE_KEYWORDS] : SITE_KEYWORDS),
    alternates: buildAlternates(canonical),
    robots: { index: false, follow: true },
    ...buildSocialMetadata({
      title: withSiteName(title),
      description,
      url: `${siteUrl()}${canonical}`,
      type: "website",
    }),
  };
}

async function SearchContent({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const q = first(sp.q)?.trim() || "";
  const page = Math.max(1, Number.parseInt(first(sp.page) ?? "1", 10) || 1);
  const sort = ["latest", "oldest", "popular", "title"].includes(first(sp.sort) ?? "")
    ? (first(sp.sort) as string)
    : "latest";

  let articles: Awaited<ReturnType<typeof getArticles>>["articles"] = [];
  let totalPages = 1;
  let failed = false;

  if (q) {
    try {
      const result = await getArticles({ q, page, limit: 10, sort });
      articles = result.articles;
      totalPages = result.meta?.totalPages ?? 1;
    } catch {
      failed = true;
    }
  }

  return (
    <div className="listing-page search-page">
      <header className="search-header">
        <h1 className="listing-header__title">Search TheInfotik</h1>
        <form className="search-form" method="get" action="/search" role="search">
          <label htmlFor="search-q" className="sr-only">
            Search query
          </label>
          <input
            id="search-q"
            className="input"
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search articles, topics, tags…"
            autoComplete="off"
          />
          <button className="btn btn--primary" type="submit">
            Search
          </button>
        </form>
      </header>

      {failed ? (
        <div className="empty-state">
          <p>Search is temporarily unavailable. Please try again shortly.</p>
        </div>
      ) : !q ? (
        <div className="empty-state">
          <p>Enter a keyword above to find stories.</p>
        </div>
      ) : (
        <ListingView
          title={`Results for “${q}”`}
          description={articles.length === 0 ? "No matching stories were found. Try a different keyword." : "Latest stories matching your search."}
          basePath="/search"
          extraQuery={{ q }}
          articles={articles}
          page={page}
          totalPages={totalPages}
          sort={sort}
          emptyMessage="No matching stories found."
        />
      )}
    </div>
  );
}

export default function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="site-main">
      <div className="container">
        <Suspense fallback={<div className="page-loading" role="status"><div className="skeleton skeleton--title" /><span className="sr-only">Loading search…</span></div>}>
          <SearchContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
