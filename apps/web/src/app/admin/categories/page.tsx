"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { apiFetch, ApiError, Category } from "@/lib/api";

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchCategories = useCallback(() => {
    let active = true;
    apiFetch<Category[]>("/categories?all=1")
      .then((payload) => {
        if (!active) return;
        setCategories(payload.data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load categories");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  if (loading) return <div className="space-y-4"><div className="h-10 w-48 animate-pulse rounded-xl bg-muted" /><div className="h-80 animate-pulse rounded-2xl bg-muted" /></div>;
  if (error) return <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6"><h1 className="text-2xl font-bold">Categories</h1><p className="mt-2 text-sm text-destructive">{error}</p></div>;

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Categories</h1>
          <p className="mt-1 text-sm text-muted-foreground">Organize articles into sections and subsections.</p>
        </div>
        <Link className="inline-flex items-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90" href="/admin/categories/new">+ New Category</Link>
      </header>

      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm"><div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm">
          <thead>
            <tr>
              <th>Name</th>
              <th>Slug</th>
              <th>Articles</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {categories.length === 0 ? (
              <tr><td colSpan={5} className="muted">No categories found.</td></tr>
            ) : (
              categories.map((cat) => (
                <tr key={cat.id} className="border-t transition hover:bg-muted/40">
                  <td className="px-5 py-4">
                    <Link href={`/admin/categories/${cat.id}/edit`}>{cat.name}</Link>
                    <div className="muted">{cat.parentId ? "Subcategory" : "Top-level"}</div>
                  </td>
                  <td className="px-5 py-4 text-muted-foreground">{cat.slug}</td>
                  <td className="px-5 py-4">{cat.articleCount ?? cat._count?.articles ?? 0}</td>
                  <td className="px-5 py-4">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${cat.isActive ? "bg-emerald-500/10 text-emerald-600" : "bg-destructive/10 text-destructive"}`}>
                      {cat.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <Link className="admin-link" href={`/admin/categories/${cat.id}/edit`}>Edit</Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table></div></div>
    </div>
  );
}
