"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch, ApiError, ArticleListItem, formatDateTime, User } from "@/lib/api";

interface Overview {
  totals: {
    articles: number;
    publishedArticles: number;
    users: number;
    media: number;
    pendingComments: number;
    newsletterSubscribers: number;
    totalViews: number;
  };
  articleStatusCounts: Record<string, number>;
  views: { today: number; last7Days: number; last30Days: number };
  topArticles: {
    id: string;
    title: string;
    slug: string;
    viewCount: number;
    publishedAt: string | null;
    category: { name: string; slug: string };
    author: { name: string; username: string };
  }[];
  topCategories: { id: string; name: string; slug: string; articleCount: number; views: number }[];
  topAuthors: { id: string; name: string; username: string; articleCount: number; views: number }[];
  recentAudit: {
    id: string;
    action: string;
    entityType: string;
    entityId: string | null;
    createdAt: string;
    user: { name: string; username: string } | null;
  }[];
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiFetch<Overview>("/analytics/overview")
      .then((payload) => {
        if (active) setData(payload.data);
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : "Could not load analytics");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <div className="space-y-6"><div className="h-10 w-56 animate-pulse rounded-xl bg-muted" /><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-muted" />)}</div></div>;
  if (error || !data) {
    return (
      <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6">
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="mt-2 text-sm text-destructive">{error || "Analytics unavailable."}</p>
      </div>
    );
  }

  const { totals, views, articleStatusCounts } = data;

  return (
    <div className="space-y-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">Newsroom performance, publishing pipeline and audience activity.</p>
        </div>
        <Link className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90" href="/admin/articles/new">+ New Article</Link>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <span>Published articles</span>
          <strong>{totals.publishedArticles}</strong>
          <small>{totals.articles} total articles</small>
        </div>
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <span>Total views</span>
          <strong>{totals.totalViews.toLocaleString()}</strong>
          <small>{views.today.toLocaleString()} today</small>
        </div>
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <span>Views this week</span>
          <strong>{views.last7Days.toLocaleString()}</strong>
          <small>{views.last30Days.toLocaleString()} in 30 days</small>
        </div>
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <span>Pending comments</span>
          <strong>{totals.pendingComments}</strong>
          <small>Awaiting moderation</small>
        </div>
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <span>Registered users</span>
          <strong>{totals.users}</strong>
          <small>{totals.newsletterSubscribers} newsletter subscribers</small>
        </div>
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <span>Media uploads</span>
          <strong>{totals.media}</strong>
          <small>Images in library</small>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-2xl border bg-card p-6 shadow-sm">
          <h2 className="text-lg font-semibold">Article pipeline</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {["DRAFT", "PENDING_REVIEW", "APPROVED", "PUBLISHED", "REJECTED", "ARCHIVED"].map((status) => (
              <Link
                key={status}
                href={`/admin/articles?status=${status}`}
                className="rounded-xl border bg-background p-4 transition hover:border-primary hover:bg-primary/5"
              >
                <span className="block text-xs font-medium uppercase text-muted-foreground">{status.replace("_", " ")}</span>
                <strong className="mt-2 block text-2xl">{articleStatusCounts[status] ?? 0}</strong>
              </Link>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border bg-card p-6 shadow-sm">
          <h2 className="text-lg font-semibold">Top categories</h2>
          {data.topCategories.length === 0 ? (
            <p className="muted">No category data yet.</p>
          ) : (
            <ul className="mt-4 divide-y">
              {data.topCategories.map((category) => (
                <li key={category.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <span>{category.name}</span>
                  <span className="muted">{category.articleCount} articles · {category.views.toLocaleString()} views</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <section className="rounded-2xl border bg-card p-6 shadow-sm">
          <h2 className="text-lg font-semibold">Most read articles</h2>
          {data.topArticles.length === 0 ? (
            <p className="muted">No published articles yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm">
                <thead>
                  <tr><th>Article</th><th>Category</th><th>Views</th></tr>
                </thead>
                <tbody>
                  {data.topArticles.map((article) => (
                    <tr key={article.id}>
                      <td>
                        <Link href={`/${article.slug}`} target="_blank">{article.title}</Link>
                        <div className="muted">{article.author.name}</div>
                      </td>
                      <td>{article.category.name}</td>
                      <td>{article.viewCount.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-2xl border bg-card p-6 shadow-sm">
          <h2 className="text-lg font-semibold">Top authors</h2>
          {data.topAuthors.length === 0 ? (
            <p className="muted">No author data yet.</p>
          ) : (
            <ul className="mt-4 divide-y">
              {data.topAuthors.map((author) => (
                <li key={author.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <Link href={`/author/${author.username}`} target="_blank">{author.name}</Link>
                  <span className="muted">{author.articleCount} articles · {author.views.toLocaleString()} views</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {data.recentAudit.length > 0 && (
        <section className="rounded-2xl border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold">Recent admin activity</h2>
            <Link href="/admin/audit-logs" className="admin-link">All audit logs →</Link>
          </div>
          <ul className="mt-4 divide-y">
            {data.recentAudit.map((entry) => (
              <li key={entry.id} className="flex flex-col justify-between gap-1 py-3 text-sm sm:flex-row">
                <span>
                  <strong>{entry.user?.name ?? "System"}</strong> · {entry.action.replace(/_/g, " ").toLowerCase()}{" "}
                  <span className="muted">{entry.entityType}</span>
                </span>
                <span className="muted">{formatDateTime(entry.createdAt)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

// Keep type import referenced for downstream maintenance tooling.
export type { User, ArticleListItem };
