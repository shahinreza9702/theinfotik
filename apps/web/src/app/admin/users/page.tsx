"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { apiFetch, ApiError, User } from "@/lib/api";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchUsers = useCallback(() => {
    let active = true;
    apiFetch<User[]>("/users?limit=100")
      .then((payload) => {
        if (!active) return;
        setUsers(payload.data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load users");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  if (loading) return <div className="admin-loading" role="status"><p>Loading users…</p></div>;
  if (error) return <div className="admin-card"><h1 className="admin-page-title">Users</h1><p className="form-error">{error}</p></div>;

  return (
    <div className="admin-page">
      <header className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Users</h1>
          <p className="admin-page-subtitle">Manage accounts, roles and account status.</p>
        </div>
      </header>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Username</th>
              <th>Email</th>
              <th>Role</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 ? (
              <tr><td colSpan={6} className="muted">No users found.</td></tr>
            ) : (
              users.map((user) => (
                <tr key={user.id}>
                  <td>{user.name}</td>
                  <td>@{user.username}</td>
                  <td>{user.email || "—"}</td>
                  <td>
                    <span className={`badge badge--${user.role.toLowerCase()}`}>{user.role.replace("_", " ")}</span>
                  </td>
                  <td>
                    <span className={`badge ${user.isActive ? "badge--success" : "badge--danger"}`}>
                      {user.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="actions">
                    <Link className="admin-link" href={`/admin/users/${user.id}/edit`}>Edit</Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
