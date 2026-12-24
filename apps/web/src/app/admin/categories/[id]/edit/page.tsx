"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch, ApiError, Category } from "@/lib/api";

export default function AdminCategoryEditPage({ params }: { params: Promise<{ id: string }> }) {
  const [category, setCategory] = useState<Category | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [categoryId, setCategoryId] = useState("");

  const [form, setForm] = useState<{
    name: string;
    slug: string;
    description: string;
    isActive: boolean;
    sortOrder: number;
  }>({
    name: "",
    slug: "",
    description: "",
    isActive: true,
    sortOrder: 0,
  });

  useEffect(() => {
    let active = true;
    let resolvedId = "";
    params.then((p) => {
      resolvedId = p.id;
      setCategoryId(resolvedId);
    });

    apiFetch<Category>(`/categories/${resolvedId}`)
      .then((payload) => {
        if (!active) return;
        setCategory(payload.data);
        setForm({
          name: payload.data.name,
          slug: payload.data.slug,
          description: payload.data.description ?? "",
          isActive: payload.data.isActive,
          sortOrder: payload.data.sortOrder,
        });
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load category");
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [params]);

  const handleChange = (key: string, value: unknown) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryId) return;
    setSaving(true);
    try {
      await apiFetch(`/categories/${categoryId}`, {
        method: "PATCH",
        body: {
          name: form.name,
          slug: form.slug || undefined,
          description: form.description || null,
          isActive: form.isActive,
          sortOrder: form.sortOrder,
        },
      });
      window.location.href = "/admin/categories";
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update category");
      setSaving(false);
    }
  };

  if (loading) return <div className="admin-loading" role="status"><p>Loading category…</p></div>;
  if (error) return <div className="admin-card"><h1 className="admin-page-title">Edit Category</h1><p className="form-error">{error}</p></div>;
  if (!category) return <div className="admin-card">Category not found.</div>;

  return (
    <div className="admin-page">
      <header className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Edit Category</h1>
          <p className="admin-page-subtitle">{category.name}</p>
        </div>
        <Link className="btn" href={`/admin/categories/${categoryId}`}>Back</Link>
      </header>

      <form onSubmit={handleSubmit} className="admin-form" noValidate>
        <div className="admin-form-grid">
          <div className="admin-form-field">
            <label className="admin-form-label">Name *</label>
            <input
              name="name"
              defaultValue={form.name}
              onChange={(e) => handleChange("name", e.target.value)}
              className="admin-form-input"
              required
            />
          </div>
          <div className="admin-form-field">
            <label className="admin-form-label">Slug</label>
            <input
              name="slug"
              defaultValue={form.slug}
              onChange={(e) => handleChange("slug", e.target.value)}
              className="admin-form-input"
            />
          </div>
          <div className="admin-form-field">
            <label className="admin-form-label">Description</label>
            <textarea
              name="description"
              defaultValue={form.description}
              onChange={(e) => handleChange("description", e.target.value)}
              className="admin-form-input"
              rows={3}
            />
          </div>
          <div className="admin-form-field">
            <label className="admin-form-label">Sort Order</label>
            <input
              type="number"
              name="sortOrder"
              defaultValue={form.sortOrder}
              onChange={(e) => handleChange("sortOrder", Number.parseInt(e.target.value, 10) || 0)}
              className="admin-form-input"
            />
          </div>
          <div className="admin-form-field">
            <label className="admin-form-label checkbox-label">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => handleChange("isActive", e.target.checked)}
              />
              Active
            </label>
          </div>
        </div>

        <div className="admin-form-actions">
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? "Saving…" : "Save Category"}
          </button>
        </div>
      </form>
    </div>
  );
}
