"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch, ApiError, ArticleListItem, formatDate } from "@/lib/api";

interface ArticleRow extends ArticleListItem {
  statusLabel: string;
}

export default function AdminArticlesPage() {
  const [articles, setArticles] = useState<ArticleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiFetch<ArticleListItem[]>("/articles?scope=admin&limit=100")
      .then((payload) => {
        if (!active) return;
        setArticles(payload.data.map((a) => ({ ...a, statusLabel: a.status.replace("_", " ") })));
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load articles");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <div className="space-y-4"><div className="h-10 w-48 animate-pulse rounded-xl bg-muted" /><div className="h-96 animate-pulse rounded-2xl bg-muted" /></div>;
  if (error) return <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6"><h1 className="text-2xl font-bold">Articles</h1><p className="mt-2 text-sm text-destructive">{error}</p></div>;

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Articles</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage drafts, review queue and published stories.</p>
        </div>
        <Link className="inline-flex items-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90" href="/admin/articles/new">+ New Article</Link>
      </header>

      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm"><div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm">
          <thead>
            <tr>
              <th className="px-5 py-4 font-semibold">Title</th>
              <th>Author</th>
              <th>Category</th>
              <th>Status</th>
              <th>Published</th>
              <th className="px-5 py-4 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {articles.length === 0 ? (
              <tr><td colSpan={6} className="muted">No articles found.</td></tr>
            ) : (
              articles.map((article) => (
                <tr key={article.id} className="border-t transition hover:bg-muted/40">
                  <td className="px-5 py-4">
                    <Link className="article-title-link" href={`/admin/articles/${article.id}/edit`}>{article.title}</Link>
                    <div className="muted">{article.slug}</div>
                  </td>
                  <td className="px-5 py-4">{article.author.name}</td>
                  <td className="px-5 py-4">{article.category.name}</td>
                  <td className="px-5 py-4">
                    <span className="inline-flex rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">{article.statusLabel}</span>
                  </td>
                  <td className="px-5 py-4 text-muted-foreground">{article.publishedAt ? formatDate(article.publishedAt) : "—"}</td>
                  <td className="px-5 py-4">
                    <Link className="admin-link" href={`/admin/articles/${article.id}/edit`}>Edit</Link>{" "}
                    {article.status === "PUBLISHED" && (
                      <Link className="admin-link" href={`/${article.slug}`} target="_blank" rel="noopener noreferrer">View</Link>
                    )}
                    {article.status !== "PUBLISHED" && (
                      <Link className="admin-link" href={`/admin/articles/${article.id}/preview`}>Preview</Link>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table></div></div>
    </div>
  );
}
