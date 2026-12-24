"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch, ApiError, Tag } from "@/lib/api";

export default function AdminTagEditPage({ params }: { params: Promise<{ id: string }> }) {
  const [tag, setTag] = useState<Tag | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [tagId, setTagId] = useState("");

  const [form, setForm] = useState<{ name: string; slug: string; description: string }>({
    name: "",
    slug: "",
    description: "",
  });

  useEffect(() => {
    let active = true;
    let resolvedId = "";
    params.then((p) => {
      resolvedId = p.id;
      setTagId(resolvedId);
    });

    apiFetch<Tag>(`/tags/${resolvedId}`)
      .then((payload) => {
        if (!active) return;
        setTag(payload.data);
        setForm({
          name: payload.data.name,
          slug: payload.data.slug,
          description: payload.data.description ?? "",
        });
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load tag");
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [params]);

  const handleChange = (key: string, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tagId) return;
    setSaving(true);
    try {
      await apiFetch(`/tags/${tagId}`, {
        method: "PATCH",
        body: {
          name: form.name,
          slug: form.slug || undefined,
          description: form.description || null,
        },
      });
      window.location.href = "/admin/tags";
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update tag");
      setSaving(false);
    }
  };

  if (loading) return <div className="admin-loading" role="status"><p>Loading tag…</p></div>;
  if (error) return <div className="admin-card"><h1 className="admin-page-title">Edit Tag</h1><p className="form-error">{error}</p></div>;
  if (!tag) return <div className="admin-card">Tag not found.</div>;

  return (
    <div className="admin-page">
      <header className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Edit Tag</h1>
          <p className="admin-page-subtitle">{tag.name}</p>
        </div>
        <Link className="btn" href={`/admin/tags/${tagId}`}>Back</Link>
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
        </div>

        <div className="admin-form-actions">
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? "Saving…" : "Save Tag"}
          </button>
        </div>
      </form>
    </div>
  );
}
