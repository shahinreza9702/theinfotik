"use client";

import Link from "next/link";
import { useState } from "react";
import { apiFetch } from "@/lib/api";

export default function AdminCategoryNewPage() {
  const [form, setForm] = useState<{ name: string; slug: string; description: string; sortOrder: number }>({
    name: "",
    slug: "",
    description: "",
    sortOrder: 0,
  });
  const [saving, setSaving] = useState(false);

  const handleChange = (key: string, value: string | number) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/categories", {
        method: "POST",
        body: {
          name: form.name,
          slug: form.slug || undefined,
          description: form.description || null,
          sortOrder: form.sortOrder,
        },
      });
      window.location.href = "/admin/categories";
    } catch {
      setSaving(false);
    }
  };

  return (
    <div className="admin-page">
      <header className="admin-page-head">
        <div>
          <h1 className="admin-page-title">New Category</h1>
          <p className="admin-page-subtitle">Create a content category.</p>
        </div>
        <Link className="btn" href="/admin/categories">Cancel</Link>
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
              placeholder="Auto-generated from name"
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
        </div>

        <div className="admin-form-actions">
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? "Creating…" : "Create Category"}
          </button>
        </div>
      </form>
    </div>
  );
}
