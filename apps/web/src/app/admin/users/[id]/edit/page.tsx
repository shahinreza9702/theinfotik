"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch, ApiError, User } from "@/lib/api";

type Role = "SUPER_ADMIN" | "ADMIN" | "EDITOR" | "AUTHOR" | "MODERATOR" | "READER";

export default function AdminUserEditPage({ params }: { params: Promise<{ id: string }> }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [userId, setUserId] = useState("");

  const [form, setForm] = useState<{
    name: string;
    username: string;
    email: string;
    role: Role;
    isActive: boolean;
    bio: string;
  }>({
    name: "",
    username: "",
    email: "",
    role: "READER",
    isActive: true,
    bio: "",
  });

  useEffect(() => {
    let active = true;
    let resolvedId = "";
    params.then((p) => {
      resolvedId = p.id;
      setUserId(resolvedId);
    });

    apiFetch<User>(`/users/${resolvedId}`)
      .then((payload) => {
        if (!active) return;
        setUser(payload.data);
        setForm({
          name: payload.data.name,
          username: payload.data.username,
          email: payload.data.email || "",
          role: payload.data.role,
          isActive: payload.data.isActive ?? true,
          bio: payload.data.bio || "",
        });
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load user");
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
    if (!userId) return;
    setSaving(true);
    try {
      await apiFetch(`/users/${userId}`, {
        method: "PATCH",
        body: {
          name: form.name,
          username: form.username,
          email: form.email,
          bio: form.bio || null,
          isActive: form.isActive,
        },
      });
      window.location.href = "/admin/users";
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update user");
      setSaving(false);
    }
  };

  const handleRoleChange = async (role: Role) => {
    if (!userId) return;
    try {
      await apiFetch(`/users/${userId}/role`, {
        method: "PATCH",
        body: { role },
      });
      setForm((prev) => ({ ...prev, role }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update role");
    }
  };

  if (loading) return <div className="admin-loading" role="status"><p>Loading user…</p></div>;
  if (error) return <div className="admin-card"><h1 className="admin-page-title">Edit User</h1><p className="form-error">{error}</p></div>;
  if (!user) return <div className="admin-card">User not found.</div>;

  return (
    <div className="admin-page">
      <header className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Edit User</h1>
          <p className="admin-page-subtitle">{user.name}</p>
        </div>
        <Link className="btn" href={`/admin/users/${userId}`}>Back</Link>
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
            <label className="admin-form-label">Username *</label>
            <input
              name="username"
              defaultValue={form.username}
              onChange={(e) => handleChange("username", e.target.value)}
              className="admin-form-input"
              required
            />
          </div>
          <div className="admin-form-field">
            <label className="admin-form-label">Email *</label>
            <input
              type="email"
              name="email"
              defaultValue={form.email}
              onChange={(e) => handleChange("email", e.target.value)}
              className="admin-form-input"
              required
            />
          </div>
          <div className="admin-form-field">
            <label className="admin-form-label">Role</label>
            <select
              name="role"
              value={form.role}
              onChange={(e) => handleRoleChange(e.target.value as Role)}
              className="admin-form-input"
            >
              <option value="SUPER_ADMIN">Super Admin</option>
              <option value="ADMIN">Admin</option>
              <option value="EDITOR">Editor</option>
              <option value="AUTHOR">Author</option>
              <option value="MODERATOR">Moderator</option>
              <option value="READER">Reader</option>
            </select>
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
          <div className="admin-form-field full">
            <label className="admin-form-label">Bio</label>
            <textarea
              name="bio"
              defaultValue={form.bio}
              onChange={(e) => handleChange("bio", e.target.value)}
              className="admin-form-input"
              rows={3}
            />
          </div>
        </div>

        <div className="admin-form-actions">
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? "Saving…" : "Save User"}
          </button>
        </div>
      </form>
    </div>
  );
}
