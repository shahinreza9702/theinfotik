"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { apiFetch, ApiError, Tag } from "@/lib/api";

export default function AdminTagsPage() {
  const [tags, setTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchTags = useCallback(() => {
    let active = true;
    apiFetch<Tag[]>("/tags?limit=200")
      .then((payload) => {
        if (!active) return;
        setTags(payload.data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load tags");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    fetchTags();
  }, [fetchTags]);

  if (loading) return <div className="space-y-4"><div className="h-10 w-48 animate-pulse rounded-xl bg-muted" /><div className="h-80 animate-pulse rounded-2xl bg-muted" /></div>;
  if (error) return <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6"><h1 className="text-2xl font-bold">Tags</h1><p className="mt-2 text-sm text-destructive">{error}</p></div>;

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Tags</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage editorial tags used across articles.</p>
        </div>
        <Link className="inline-flex items-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90" href="/admin/tags/new">+ New Tag</Link>
      </header>

      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm"><div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm">
          <thead>
            <tr>
              <th>Name</th>
              <th>Slug</th>
              <th>Articles</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {tags.length === 0 ? (
              <tr><td colSpan={4} className="muted">No tags found.</td></tr>
            ) : (
              tags.map((tag) => (
                <tr key={tag.id} className="border-t transition hover:bg-muted/40">
                  <td className="px-5 py-4 font-medium">{tag.name}</td>
                  <td className="px-5 py-4 text-muted-foreground">{tag.slug}</td>
                  <td className="px-5 py-4">{tag.articleCount ?? 0}</td>
                  <td className="px-5 py-4">
                    <Link className="admin-link" href={`/admin/tags/${tag.id}/edit`}>Edit</Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table></div></div>
    </div>
  );
}
