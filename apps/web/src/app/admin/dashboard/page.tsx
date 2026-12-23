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

  if (loading) return <div className="admin-loading" role="status"><p>Loading dashboard…</p></div>;
  if (error || !data) {
    return (
      <div className="admin-card">
        <h1 className="admin-page-title">Dashboard</h1>
        <p className="form-error">{error || "Analytics unavailable."}</p>
      </div>
    );
  }

  const { totals, views, articleStatusCounts } = data;

  return (
    <div className="admin-page">
      <header className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Dashboard</h1>
          <p className="admin-page-subtitle">Newsroom performance, publishing pipeline and audience activity.</p>
        </div>
        <Link className="btn btn--primary" href="/admin/articles/new">+ New Article</Link>
      </header>

      <div className="admin-stat-grid">
        <div className="admin-stat">
          <span>Published articles</span>
          <strong>{totals.publishedArticles}</strong>
          <small>{totals.articles} total articles</small>
        </div>
        <div className="admin-stat">
          <span>Total views</span>
          <strong>{totals.totalViews.toLocaleString()}</strong>
          <small>{views.today.toLocaleString()} today</small>
        </div>
        <div className="admin-stat">
          <span>Views this week</span>
          <strong>{views.last7Days.toLocaleString()}</strong>
          <small>{views.last30Days.toLocaleString()} in 30 days</small>
        </div>
        <div className="admin-stat">
          <span>Pending comments</span>
          <strong>{totals.pendingComments}</strong>
          <small>Awaiting moderation</small>
        </div>
        <div className="admin-stat">
          <span>Registered users</span>
          <strong>{totals.users}</strong>
          <small>{totals.newsletterSubscribers} newsletter subscribers</small>
        </div>
        <div className="admin-stat">
          <span>Media uploads</span>
          <strong>{totals.media}</strong>
          <small>Images in library</small>
        </div>
      </div>

      <div className="admin-grid-2">
        <section className="admin-card">
          <h2 className="admin-card__title">Article pipeline</h2>
          <div className="pipeline">
            {["DRAFT", "PENDING_REVIEW", "APPROVED", "PUBLISHED", "REJECTED", "ARCHIVED"].map((status) => (
              <Link
                key={status}
                href={`/admin/articles?status=${status}`}
                className={`pipeline__item pipeline__item--${status.toLowerCase()}`}
              >
                <span>{status.replace("_", " ")}</span>
                <strong>{articleStatusCounts[status] ?? 0}</strong>
              </Link>
            ))}
          </div>
        </section>

        <section className="admin-card">
          <h2 className="admin-card__title">Top categories</h2>
          {data.topCategories.length === 0 ? (
            <p className="muted">No category data yet.</p>
          ) : (
            <ul className="admin-rank-list">
              {data.topCategories.map((category) => (
                <li key={category.id}>
                  <span>{category.name}</span>
                  <span className="muted">{category.articleCount} articles · {category.views.toLocaleString()} views</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="admin-grid-2">
        <section className="admin-card">
          <h2 className="admin-card__title">Most read articles</h2>
          {data.topArticles.length === 0 ? (
            <p className="muted">No published articles yet.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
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

        <section className="admin-card">
          <h2 className="admin-card__title">Top authors</h2>
          {data.topAuthors.length === 0 ? (
            <p className="muted">No author data yet.</p>
          ) : (
            <ul className="admin-rank-list">
              {data.topAuthors.map((author) => (
                <li key={author.id}>
                  <Link href={`/author/${author.username}`} target="_blank">{author.name}</Link>
                  <span className="muted">{author.articleCount} articles · {author.views.toLocaleString()} views</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {data.recentAudit.length > 0 && (
        <section className="admin-card">
          <div className="admin-card__head">
            <h2 className="admin-card__title">Recent admin activity</h2>
            <Link href="/admin/audit-logs" className="admin-link">All audit logs →</Link>
          </div>
          <ul className="admin-activity">
            {data.recentAudit.map((entry) => (
              <li key={entry.id}>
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
