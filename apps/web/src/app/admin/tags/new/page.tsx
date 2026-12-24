"use client";

import Link from "next/link";
import { useState } from "react";
import { apiFetch } from "@/lib/api";

export default function AdminTagNewPage() {
  const [form, setForm] = useState<{ name: string; slug: string; description: string }>({
    name: "",
    slug: "",
    description: "",
  });
  const [saving, setSaving] = useState(false);

  const handleChange = (key: string, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/tags", {
        method: "POST",
        body: {
          name: form.name,
          slug: form.slug || undefined,
          description: form.description || null,
        },
      });
      window.location.href = "/admin/tags";
    } catch {
      setSaving(false);
    }
  };

  return (
    <div className="admin-page">
      <header className="admin-page-head">
        <div>
          <h1 className="admin-page-title">New Tag</h1>
          <p className="admin-page-subtitle">Create an editorial tag.</p>
        </div>
        <Link className="btn" href="/admin/tags">Cancel</Link>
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
        </div>

        <div className="admin-form-actions">
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? "Creating…" : "Create Tag"}
          </button>
        </div>
      </form>
    </div>
  );
}
