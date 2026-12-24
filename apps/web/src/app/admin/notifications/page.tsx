"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch, ApiError } from "@/lib/api";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export default function AdminNotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchNotifications = useCallback(() => {
    let active = true;
    apiFetch<NotificationItem[]>("/notifications?limit=100")
      .then((payload) => {
        if (!active) return;
        setNotifications(payload.data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load notifications");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  if (loading) return <div className="admin-loading" role="status"><p>Loading notifications…</p></div>;
  if (error) return <div className="admin-card"><h1 className="admin-page-title">Notifications</h1><p className="form-error">{error}</p></div>;

  return (
    <div className="admin-page">
      <header className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Notifications</h1>
          <p className="admin-page-subtitle">System and editorial notifications.</p>
        </div>
      </header>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Type</th>
              <th>Read</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {notifications.length === 0 ? (
              <tr><td colSpan={4} className="muted">No notifications found.</td></tr>
            ) : (
              notifications.map((n) => (
                <tr key={n.id}>
                  <td>
                    <strong>{n.title}</strong>
                    <div className="muted">{n.message}</div>
                  </td>
                  <td>{n.type.replace("_", " ")}</td>
                  <td>
                    <span className={`badge ${n.isRead ? "badge--success" : "badge--warning"}`}>
                      {n.isRead ? "Read" : "Unread"}
                    </span>
                  </td>
                  <td>{new Date(n.createdAt).toLocaleDateString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
